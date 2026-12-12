---
title: MIT 6.5940 Chapter I - Efficient Inference
published: 2026-12-05
updated: 2026-12-10
---

## Pruning and Sparsity

![20261204-200649](./assets/mit65940-chapter-1/20261204-200649.jpg)

可以表述为一个优化问题，在保持非零参数小于目标值 N 的前提下，找到使得损失最小的权重

![20261204-215454](./assets/mit65940-chapter-1/20261204-215454.jpg)

简单的删除接近 0 的参数，会导致 acc 快速下降，但是接着进行 finetuning 可以让参数分布变得平滑，恢复 acc，性能甚至比 dense 还好，因为减少了 overfit

![20261204-215632](./assets/mit65940-chapter-1/20261204-215632.jpg)

通过不断迭代，可以做到更高的压缩率并保持 acc

### Pruning Granularity

剪枝可以在不同粒度上进行，从结构化到非结构化

![20261204-220927](./assets/mit65940-chapter-1/20261204-220927.jpg)

前者很灵活，可以针对性的剪掉无用的点，但是不规则也导致其难以加速

后者按行来进行剪枝，很好加速，但是可能会把有用的点也剪掉

以 CNN 为例，我们可以更详细的看到不同粒度

![20261204-221917](./assets/mit65940-chapter-1/20261204-221917.jpg)

- Fine-grained Pruning：最灵活，压缩率最高，但很难在 GPU 上获得真正的加速
- Pattern-based Pruning：采用 N:M Sparsity，经典数值为 2:4

![20261204-222205](./assets/mit65940-chapter-1/20261204-222205.jpg)

每连续 M 个元素中，剪掉 N 个，形成更小的 matrix 来进行后续的计算（同时需要维护一个很小的 index matrix 来还原每个元素的位置），nvidia 已经提供了硬件支持，这个粒度下既可以获得很好的加速，又可以维持 acc

- Channel-level Pruning：最直接，但是能达到的压缩率没那么好

![20261204-222608](./assets/mit65940-chapter-1/20261204-222608.jpg)

每层对 channel 选择不同的压缩率，效果更好

### Pruning Criterion

**启发式方法**，把小的权重干掉

按元素看，可以使用绝对值

![20261204-223825](./assets/mit65940-chapter-1/20261204-223825.jpg)

按行看，可以使用范数来比较

![20261204-224018](./assets/mit65940-chapter-1/20261204-224018.jpg)

**基于缩放因子**，越小则越无用

![20261204-224703](./assets/mit65940-chapter-1/20261204-224703.jpg)

**基于二阶矩阵**

![20261204-224923](./assets/mit65940-chapter-1/20261204-224923.jpg)

但 Hessian 矩阵很难算，不实用

---

我们还可以选择 prune 掉整个神经元

![20261204-225349](./assets/mit65940-chapter-1/20261204-225349.jpg)

**基于零值百分比的剪枝**

![20261204-230224](./assets/mit65940-chapter-1/20261204-230224.jpg)

ReLU 会产生 0 值，我们可以计算 0 值的比例来决定删掉哪个 channel 对应的 filter

**基于回归**

![20261204-232647](./assets/mit65940-chapter-1/20261204-232647.jpg)

先选出要删掉的通道，再调整剩下的权重来补偿误差

### Pruning Criterion

层与层之间对 pruning 的敏感度不同，如何找到每层最合适的 pruning criterion？

![20261205-010302](./assets/mit65940-chapter-1/20261205-010302.jpg)

最简单的方法，对模型的所有层进行敏感度分析，设定一个阈值 T，找到每层对应的压缩率

但是这种方法显然不是最优的，因为我们并没有考虑层与层之间的交互

#### AMC: AutoML for Model Compression

AMC 使用强化学习来自动化寻找更优的每层压缩率

https://arxiv.org/abs/1802.03494

![20261205-012641](./assets/mit65940-chapter-1/20261205-012641.jpg)

![20261205-013611](./assets/mit65940-chapter-1/20261205-013611.jpg)

Reward 中，可以再乘一个 log(FLOP)来惩罚 FLOP，使用 log 是因为一个工程观察，也可以把 latency 放进去，需要提前做一个和 latency 查找表来提高迭代速度

![20261205-014130](./assets/mit65940-chapter-1/20261205-014130.jpg)

FLOP 和 acc 大致成 log 关系，也就是说，log(FLOP)和 acc 大致为线性关系，这样做可以防止强化学习时偏好削减 FLOP 而导致 acc 降低太多

![20261205-015520](./assets/mit65940-chapter-1/20261205-015520.jpg)

最终强化学习的结果击败了人类专家，对比的是 han song 花了一周剪出的模型

Agent 自己探索，发现 1x1 卷积冗余比较少，3x3 卷积冗余比较多

![20261205-015626](./assets/mit65940-chapter-1/20261205-015626.jpg)

此外，可以发现，大模型+剪枝的效果要好于重新训练的相近的小模型

![20261205-015844](./assets/mit65940-chapter-1/20261205-015844.jpg)

#### NetAdapt

迭代式的改进，先构建延迟查找表方便后续使用

然后进行多次迭代，每次迭代的模型需要满足 Latency 减少 Delta R

每次迭代中，对每一层分别进行 pruning，然后分别进行短期微调，选择有最高 acc 的模型进入下一轮

当模型整体的 Latency 小于 constraint 时，迭代完成，进行长期微调恢复 acc

![20261205-024954](./assets/mit65940-chapter-1/20261205-024954.jpg)

这样我们可以得到一系列的模型

![20261205-025034](./assets/mit65940-chapter-1/20261205-025034.jpg)

### Fine-tuning / Training

![20261205-032949](./assets/mit65940-chapter-1/20261205-032949.jpg)

通过 prune-train 不断迭代，效果更好

我们在训练和微调中也常使用 regularization 惩罚非零参数，鼓励模型使用更小的参数

### System Support for Sparsity

经过剪枝，我们得到了理论上更小的模型，更少的 FLOPs，但这只是一半的工作，我们还需要将理论上的加速转换为实际测得的加速，在硬件上实现加速是另一半的工作

#### EIE: Efficient Inference Engine

专用的推理芯片，遵循两个非常简单的规则：

1. 跳过 0 权重：0 x A = 0，即静态权重稀疏
2. 跳过 0 激活：W x 0 = 0，即动态激活稀疏

此外，还有权重共享压缩，聚类量化将权重压缩为 4-bit（比如 2.09 和 1.92 都压成 2），计算时解码为 16bit 确保精度，这是目前 LLM W4A16 量化方案的起源，压缩后的模型足够小，可以全部放入 SRAM，消除 DRAM 访存开销

![20261205-041918](./assets/mit65940-chapter-1/20261205-041918.jpg)

主要加速矩阵向量乘，将 W 的每一行交错分配给不同的 PE，增加并行

在物理上，每个 PE 用三个表以列优先的方式来存储，即静态权重稀疏

当 a 中出现 0 时，直接跳过对应的列，即动态激活稀疏。其他情况下，只计算对应列不同 PE 的非零权重乘加就行

最后的结果经过 ReLU 后，又得到了含 0 的输入向量，进行后续的计算

![20261205-041926](./assets/mit65940-chapter-1/20261205-041926.jpg)

高效 AI 计算的第一性原理是偷懒：避免冗余计算，快速拒绝任务或推迟任务。

#### NVIDIA Tensor Core

此前介绍过的 N:M Sparsity

#### TorchSparse & PointAcc

子流形稀疏卷积

![20261205-095606](./assets/mit65940-chapter-1/20261205-095606.jpg)

通过分组来把具有相似稀疏度的卷积计算放在一起，获得计算开销和规整性的平衡

![20261205-095639](./assets/mit65940-chapter-1/20261205-095639.jpg)

PointAcc，通过 Merge Sort 来替代原本的 hash，让原本的随机访存变成顺序访存

![20261205-095813](./assets/mit65940-chapter-1/20261205-095813.jpg)

## Quantization

![20261211-211807](assets/mit65940-chapter-1/20261211-211807.jpg)

Compute is cheap, memory is expensive. 更低的精度在乘加时需要更少的能量，更重要的是，数据搬运的量也会减少

### Numeric Data Types

介绍了一些常见的数值数据类型：

- Int: unsigned int, signed int
- 16/32-bit Floating-point: IEEE 754, 1-5-10 / 1-8-23
- Google Brain Float, BF16: 1-8-7，和 FP32 相同的动态范围

![alt text](assets/mit65940-chapter-1/20261212-023133.jpg)

还有更为激进的 FP8，有两种不同的结构，E4M3 精度更高但动态范围更小，常用于推理，E5M2 精度低但动态范围大，常用于训练

![alt text](assets/mit65940-chapter-1/20261212-023341.jpg)

再激进一点，可以只用 4bit 来表示，可以更清晰的看到动态范围和精度之间的取舍
