---
title: MIT 6.5940 Intro
published: 2026-12-03
---

MIT 6.5940 是由 MIT Han Lab 开设的一门关于高效 AI 计算的课程，学习门槛不算太高

## Intro

为什么要做 Efficient AI Computing？

![20261202-203826](./assets/mit65940-intro/20261202-203826.jpg)

模型大小的增长速度远远超过硬件的发展速度，我们需要 Efficient AI Computing 来让同样的硬件能承担起更大的模型

![20261202-204120](./assets/mit65940-intro/20261202-204120.jpg)

## Efficiency Metrics

![20261203-181622](./assets/mit65940-intro/20261203-181622.jpg)

可以从 3 个角度来分析：

- 更小，减少需要的 Storage，以及网络分发需要的流量
- 更快：减小 Latency
- 更节能：保持智能水平，减少 Energy 的使用，或者说在相同的 Energy 下提供更多智能

而这些都可以归结于两方面：

- Memory-Related：数据搬运相关
  - parameters：参数数量
  - model size：模型大小，约等于#parameters * 存储每个参数所需要的 bits
  - total #activations：一次完整的前向传播中，NN 所有层 activations 的总和
  - peak #activations：推理执行过程中的任意时刻，内存中必须同时驻留的 activations 的最大值
- Computation-Related：算术计算相关
  - MAC：multiplication and accumulate，乘加运算
  - FLOP：FLoating point OPerations，静态计算量
  - FLOPS：FLOP per Second
  - OP：OPerations，静态计算量，比 FLOP 更通用，量化后的模型可能使用的是 INT 而非 FP
  - OPS：OP per Second

此外还有：

- Latency：Measures the delay for a specific task
- Throughput：Measures the rate at which data is processed

Latency 和 Throughput 没有关系

![20261203-214215](./assets/mit65940-intro/20261203-214215.jpg)

那么如何才能减少 Latency 呢？

![20261203-221639](./assets/mit65940-intro/20261203-221639.jpg)

可以看到，Computation 操作和 Memory 操作是可以并行的，那么整体的 Latency 就取决于二者中的更大值

这里引入了课程的核心概念：Compute is Cheap, Memory is Expensive

硬件算力的增长远快于内存带宽，形成了内存墙

![20261203-222824](./assets/mit65940-intro/20261203-222824.jpg)

32 位 int 加的能耗为单位 1，float 加为 9，寄存器读写为 10，int 乘为 31，float 乘为 37，片上的 SRAM cache 为 50，片外的 DRAM memory 直接升到 6400，从片外 DRAM 读取一次数据的能耗是单次 32 位 int MAC 的 200 倍

### #parameters, model size

估计比较简单，注意计算 model size 时要根据模型具体使用的参数类型来，比如 FP16 使用 2 bytes，INT8 和 FP8 使用 1 byte

### Total #activations

是训练的 Memory Bottleneck，**而非#Parameters**（在 CNN 中）

![20261204-132302](./assets/mit65940-intro/20261204-132302.jpg)

可以看到，MobileNetV2 对比 ResNet-50，#parameters 小了 4.3x，但是 total #activations 值小了 1.1x

而在 Transformer 中，由于模型本身含有大量 dense 的矩阵乘法，因此参数量极大，所以优化器状态和参数本身也是 bottleneck，此外，在长上下文、ViT、DiT 中，total #activations 仍然会迅速增加

### Peak #activations

是推理的 Memory Bottleneck，**而非#Parameters**

![20261204-131927](./assets/mit65940-intro/20261204-131927.jpg)

以 MobileNetV2 为例，在不同层间，memory usage 的分布是不平衡的

![20261204-132116](./assets/mit65940-intro/20261204-132116.jpg)

### Number of Multiply-Accumulate Operations

Multiply-Accumulate Operations，MAC

![20261204-154303](./assets/mit65940-intro/20261204-154303.jpg)

### Number of Floating Point Operations (FLOP) / Operations (OP)

乘加各算一次 FLOP，因此 1 MAC = 2 FLOPs / OPs
