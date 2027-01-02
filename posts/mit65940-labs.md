---
title: MIT 6.5940 Labs
published: 2026-12-10
updated: 2026-12-21
---

代码见https://github.com/qi7876/mit-6.5940

## Lab1

### Roofline Model

**注意，Part 3.4 的官方代码有些问题，画图时误用了最初获取的 FP32 FLOP/s 数据而非 BP16/FP16 的数据**

当我们在硬件上运行算法时，会受到三个因素的制约：

- 计算机执行数学运算的速度，OPS
- 可用于移动数据的 memory bandwidth，bytes/s
- 可用于存储数据的总内存，bytes

这些 roofline 约束让我们能给出对给定计算的时间上下界

**算数强度，Arithmetic Intensity，AI**：等于总 FLOPs 与总 Bytes 之比，对于单芯片和多芯片互联都可以这样计算

$$
\text{Arithmetic Intensity (AI)} = \frac{\text{Total Computation FLOPs}}{\text{Total Memory / Communication Bytes}}
$$

在 roofline model 中，我们将 ridge point 定义为 roofline 从 memory-bound 转变为 compute-bound 时的 AI，计算方式为

$$
\text{Ridge Point} = \frac{\text{Peak FLOP/s}}{\text{Peak Memory Bandwidth (Bytes/s)}}
$$

ridge point 也称硬件的算存比，完全由硬件决定，不同的 GPU 有不同的 ridge point。可以看到单位是 FLOP/Byte，也就是说，每搬运 1 Byte 数据要做多少次运算

roofline 有两个区域：

- **Memory-bound region** (left of ridge point): Performance = Bandwidth × AI

- **Compute-bound region** (right of ridge point): Performance = Peak FLOPs

![](assets/mit65940-labs/roofline.png)

整体可以写成

$$
\text{Performance} = \min(\text{Peak FLOP/s},\ \text{Bandwidth} \times \text{AI})
$$

可以看到，当 AI 小于 ridge point 时，此时计算单元需要等待数据，瓶颈出现在内存/通信带宽上，我们就需要提高有效带宽，减少数据搬运。
而当 AI 大于 ridge point 时，计算单元已经完全吃满了，需要换更强的硬件，或者提高算力利用率（消除分支、优化流水），或者换成 FP16/FP8 等精度提高峰值算力，或者优化算法减少计算量

特别的，从 FP32 到 FP16 时，纸面上看，有效带宽和算力应该都 2x，那 ridge point 的相对位置应该不变。但实际上并非如此，FP32 通常跑在通用单元上，而 FP16 这种低精度通常有专门的硬件加速器，比如 Tensor Core，这时峰值算力通常会暴涨 10x 左右，但有效带宽只有 2x，这就导致 ridge point 大幅度右移，让原本算法的 AI 进入 Memory bound 区，需要大量优化有效带宽。因此常说：Compute is cheap, memory is expensive。而 FP16 到 FP8 时，有效带宽和算力都 2x

在 FP16 上，我们再来对比两个加速策略：

- W4A16 FP16：权重使用 4bit，4x 提高有效带宽，然后在片上反量化到 16bit，进行 FP16 计算
- W8A8 FP8：权重使用 8bit，2x 提高有效带宽，然后在片上直接使用 FP8 计算

在低 batch 时，使用 W4A16 可以将 AI 提高 4x，减少算力空等，此时反量化的开销相当于是免费的，因为算力本来就没全部用上，但当 batch 增大时，W 只需要搬运一次，但算力需求随着 B 大幅增长，因此 AI 会继续右移进入 compute bound 区，这时反量化的开销反而会挤占算力，导致 Performance 还不如直接使用 FP16

而 W8A8 虽然只能提高 2x 的有效带宽，也就是 2xAI，但是在大 batch 下，AI 进入 compute bound 后，其因为使用 FP8，所以可以同时提高 2x 算力，并且没有反量化开销，因此这时 Performance 要好很多

因此，W4A16 更适合低延迟、小 batch 的场景，而 W8A8 更适合高吞吐、大 batch 的场景

此外，我们再来看看 GEMM 和 GEMV 的对比，我们假设硬件为 A6000，矩阵的 size 为 N，可得到 A6000 的 FP32 ridge point 是 50.390625

对于 GEMM，可计算出 FLOPs 为 N * N * N * 2，IO 为(N ** 2 * 3) * 32 / 8，故 AI 为$\frac{N}{6}$，随 N 线性增长，当 N 大于 302.34375 时，AI 就超过 ridge point 了，也就是说，对于 GEMM，几乎完全是 compute bound 的

取 Ns = [1024, 2048, 4096, 8192]作图

![](assets/mit65940-labs/gemm-roofline.png)

对于 GEMV，可计算出 FLOPs 为 N * N * 2，IO 为(N ** 2 + N * 2) * 32 / 8，故 AI 为$\frac{1}{2 + \frac{4}{N}}$，可以看到，几乎完全是 Memory bound 的

![](assets/mit65940-labs/gemv-roofline.png)

### Kernel Fusion

[Source](https://horace.io/brrr_intro.html)

可以将计算过程比作仓库和加工厂

![image-20261220180456561](./assets/mit65940-labs/image-20261220180456561.png)

第一种加工方式，如图，每次加工都完整的走完读数据、处理数据、写数据，但可以发现，这很低效，下一轮马上就会用到上一轮写的数据，于是，我们可以读取一次，处理多次，写回一次

![image-20261220180511244](./assets/mit65940-labs/image-20261220180511244.png)

经过优化后，可以节省非常多的通信开销，除此之外，还节省了 kernel launch 的开销

![image-20261220180521977](./assets/mit65940-labs/image-20261220180521977.png)

再了解一下从模型代码到 GPU 硬件的调用链：

1. 模型层（Module / Layer）：`nn.Linear(gate_proj)`，带权重参数，定义模型结构
2. 算子（Operator / Op）：linear 到 matmul 到 mm，定义数学上要算什么，背后是 PyTorch 的 ATen 库（`aten::linear / aten::mm`）
3. 后端库 / 编译器：cuBLAS / CUTLASS / Triton，提供或生成高效的底层实现
4. Kernel （GPU 核函数）：`void cutlass::Kernel2<...>`，定义怎么在硬件上并行计算
5. 硬件指令 / 计算单元：SASS 指令到 Tensor Core，GPU 实际执行计算

其中，算子和 Kernel 并不是一对一的关系：

- 1 个算子对 0 个 Kernel：比如 `aten::transpose`，只修改了 tensor 的元数据，不需要搬数据和启动 GPU 计算
- 1 个算子对多个不同 Kernel：同是 `aten::mm`，对于不同形状的矩阵，可能会调度到不同的 kernel
- 多个算子对 1 个 Kernel：进行 kernel fusion，将多个算子融合成一个 kernel，减少信息搬运开销和 kernel launch 开销

通过 Kernel Fusion，我们可以将大量的算子融合成少数 kernel，但少数 kernel 仍然存在 kernel launch 开销，我们可以继续通过 CUDA Graph 来优化，捕获并保存真实的调用顺序和显存位置后，下一次运行时 CPU 只需要发射一道指令就可以完整运行整个 graph，消除更多的 launch 开销和 GPU 空泡

## Lab2

无，整体比较简单，更多是 pytorch coding 的知识
