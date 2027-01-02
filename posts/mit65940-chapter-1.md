---
title: MIT 6.5940 Chapter I - Efficient Inference
published: 2026-12-05
updated: 2026-12-27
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

### K-Means-based Weight Quantization

![20261220-211737](./assets/mit65940-chapter-1/20261220-211737.jpg)

首先是基于 K-Means 的量化，将所有权重的值聚类后，对每一类分别量化为平均值，这样就能将原有的权重矩阵转换为存储类别的矩阵，然后我们再额外存储一个 codebook 将类别翻译回量化后的权重，在参数量较大时，我们可以忽略 codebook 的大小，因此整体可以做到 32/N x smaller（相较于 32bit）。当然，量化后，每个位置都和原来的权重存在量化误差

![20261220-212321](./assets/mit65940-chapter-1/20261220-212321.jpg)

之前我们提到过，剪枝后进行微调可以恢复精度，对于量化也是同样的，但在量化后，我们在进行反向传播改变权重大小时，需要对 codebook 中量化后的数值进行调整，因此同样需要将梯度的位置分类求平均，然后作用到对应的 codebook 的值上

![20261220-213019](./assets/mit65940-chapter-1/20261220-213019.jpg)

AlexNet on ImageNet，可以将量化和剪枝叠加，从而获得更好的效果

![20261220-213151](./assets/mit65940-chapter-1/20261220-213151.jpg)

先剪枝并微调，得到图 1，然后进行量化，得到图 2，再微调得到图 3，权重分布比较密集的地方，量化后也分布的比较密集

![20261220-213433](./assets/mit65940-chapter-1/20261220-213433.jpg)

Conv 中需要 4bits 量化来保持精度，FC 中只需要 2bits，因此 FC 中的冗余更多

![20261220-213535](./assets/mit65940-chapter-1/20261220-213535.jpg)

最后，我们还可以使用 huffman encoding 来进一步压缩，但这会让解码无法并行，需要用工程上的 trick 来弥补

![20261220-213709](./assets/mit65940-chapter-1/20261220-213709.jpg)

整体流程：剪枝并微调、量化并微调、霍夫曼编码，最终能达到 35-49x smaller

![20261220-213809](./assets/mit65940-chapter-1/20261220-213809.jpg)

然后是一个实证的例子，可以看到，比较大的模型可以压缩很多，小的模型压缩的比较少，但最后表现几乎都没有变化，那么我们可以直接从 compact model 开始，不需要先训练大模型再压缩下来

![20261220-214252](./assets/mit65940-chapter-1/20261220-214252.jpg)

需要注意，我们的压缩只是存储上的压缩，在计算和 memory access 时需要解码回来

而对于现代 LLM，我们几乎不再使用细粒度的剪枝和 huffman encoding，这样做会让权重矩阵不规则，访存的开销很大，并且 LLM 的权重包含了很多知识，并没有那么冗余，使用剪枝远没有使用量化好。我们更倾向将 sparsity 融入模型的架构，使用 moe、sparse attention 等技术

但剪枝并没有完全死掉，粗粒度的剪枝常被用来从大模型中得到小模型，一般会砍掉一些 head 或 transformer layer，然后蒸馏恢复精度

### Linear Quantization

![20261220-214738](./assets/mit65940-chapter-1/20261220-214738.jpg)

我们也可以使用一个仿射变换来量化，这能将矩阵的乘加操作放在整数计算下，S 和 Z 作为参数后面会单独算出他们的数值

![alt text](assets/mit65940-chapter-1/20261222-155649.jpg)

整体的思想是将离散的整数以相同间隔映射到浮点实数上，同时必须保证有一个整数 Z 必须能无误差的映射到浮点实数 0 上，这样 padding、relu 产生的大量 0 不会产生误差

![alt text](assets/mit65940-chapter-1/20261222-160044.jpg)

S 和 Z 的计算也很简单，我们知道浮点实数和整数之间的最大值和最小值是对应的，于是可以得到两个关系式，相减消去 Z 可以算出 S，再反代回一个式子中可得到 Z

当实数的分布比较对称时（比如权重），我们可以直接令 Z=0，这样几乎不损失动态范围，并且可以将映射化简为 $r=S \cdot q$ ，便于计算。此时 S 为 tensor 绝对最大值与正整数上界的比值

然后进行真实的计算，以一个全连接层 $r_y = r_x r_w + r_b$ 为例，输入输入使用 INT8 非对称量化，权重偏置使用 INT8 对称量化，其中偏置强制使用 INT32 对称量化，并令 $S_b = S_x S_w$

带入可得：

$$
S_y(q_y - Z_y) = S_x(q_x - Z_x) \cdot S_w q_w + S_x S_w q_b
$$

可以发现，令 $S_b = S_x S_w$ 后右侧两项的步长变得相同了，这样就可以直接合并，整理一下：

$$
q_y = \frac{S_x S_w}{S_y}(q_x q_w - q_w Z_x + q_b) + Z_y
$$

此时式中的 $- q_w Z_x + q_b$ 是可以提前计算好的，我们记作 $Q_{bias}$，同样是 INT32。这样，核心的矩阵乘法 $q_x q_w$ 按照 INT8 乘 INT32 累加，随后直接加上 INT32 的偏置

最后还剩 $\frac{S_x S_w}{S_y}$ 涉及到浮点乘法，但可以发现，这三项都可以离线计算，于是整体也可以离线计算出来。Deep Learning 是工程而非科学，实证发现这一整体取值区间通常为 0 到 1，是个小数，那么我们可以用有符号整数+右移位的方式来表示小数，最终精度为 31 位，比 FP32 的 24 位精度更高

![alt text](assets/mit65940-chapter-1/20261222-164621.jpg)

Linear Quantization 也可以作用在 conv 上，整体的计算流程如图

### Post-Training Quantization

### Quantization Granularity

我们可以对所有的 tensor 统一量化，也可以分批对部分 tensor 进行量化，前者更好实现（也更容易在 GPU 上获得真正的并行加速），后者效果更好，这其中包含了 trade-off，类似于 pruning 时的 accuracy vs implementation easiness

![alt text](assets/mit65940-chapter-1/20261224-170323.jpg)

首先是 Per-Tensor Quantization，最简单

![alt text](assets/mit65940-chapter-1/20261224-170646.jpg)

如图，以 CNN 为例，每个 conv kernel 是一个 output channel，那么在量化时直接对所有 channel 进行统一的量化，但是每个 channel 的分布差异实际上是很大的，并且还会出现 outlier，如果统一量化那么误差会很大，解决方法是 Per-Channel Quantization

![alt text](assets/mit65940-chapter-1/20261224-171110.jpg)

针对每个 output channel 进行单独的量化，最终误差要比整体一次性量化小。那么如果我们分的再细一些呢？在每个 output channel 中继续分割，这样就引出了 Group Quantization

![alt text](assets/mit65940-chapter-1/20261224-171603.jpg)

VS-Quant 引入了更细粒度的缩放因子，在 activations 中，对于每个小 vector 有一个缩放因子，同时 per-tensor 还有一个整体的缩放因子，而对于 weight，则进一步细化到 per-channel 有一个缩放因子

![alt text](assets/mit65940-chapter-1/20261224-184837.jpg)

此外，还有 MX 量化，将 channel 切分为 L1 Group，然后再切分为 L0 Group，各自带一个缩放因子

| 格式  | 元素格式                | 块大小 (沿 KKK 维) | Scale 格式                        | 有效位宽 |
| ----- | ----------------------- | :----------------: | --------------------------------- | :------: |
| MXFP8 | `E4M3` / `E5M2` (8-bit) |         32         | `UE8M0` (8-bit 纯 2 的幂)         | 8.25 bit |
| MXFP6 | `E3M2` / `E2M3` (6-bit) |         32         | `UE8M0` (8-bit 纯 2 的幂)         | 6.25 bit |
| MXFP4 | `E2M1` (4-bit)          |         32         | `UE8M0` (8-bit 纯 2 的幂)         | 4.25 bit |
| NVFP4 | `E2M1` (4-bit)          |         16         | FP8 (`UE4M3`) + FP32 (per-tensor) | 4.50 bit |

后续在 MX 上制定了 MX v1.0 标准，去掉了 L0 Group，改为让每个元素自带少量指数位，整体更加规整，对应的 data type 为 MXFP4、MXFP6、MXFP8，此外 nv 自己又加了一个 NVFP4，是 blackwell 专属的格式。可以看到，MXFP4 的 scale 是 UE8M0，尺度变化很大，NVFP4 将块大小砍半，scale 换成 FP8，提高了精度，并加上了一个 FP32 作为 per-tensor 的 scale 保证 FP8 不会溢出

### Dynamic Range Clipping

不同于 weight，activations 随不同输入的变化幅度很大，并且同样需要在模型部署前确定。

第一种方法，在训练时用指数移动平均记录范围

![alt text](assets/mit65940-chapter-1/20261224-200129.jpg)

第二种方法，训练完成后用一批校准数据来确定范围

![alt text](assets/mit65940-chapter-1/20261224-200226.jpg)

但有个问题，离群值会把最大/最小值推的很高，从而损失了整体的表征能力，所以我们可以把离群的部分 clipping 掉

![alt text](assets/mit65940-chapter-1/20261224-200640.jpg)

第一种方式是最小化输入和重建的量化输入之间的 MSE，这是一种偏暴力搜索的方法，我们还可以假设输入是 gaussian 或者 laplace 分布，这样就能直接数值求解出最优解

![alt text](assets/mit65940-chapter-1/20261225-120843.jpg)

如果不进行 clipping，极端值会拉大量化后的步长尺度，导致整体的量化误差变得很大，clipping 去掉 outliers 后，可以减少量化误差

![alt text](assets/mit65940-chapter-1/20261224-200645.jpg)

另一方式是最小化量化前后的 KL 散度

![alt text](assets/mit65940-chapter-1/20261225-115759.jpg)

### Rounding

![20261225-123032](./assets/mit65940-chapter-1/20261225-123032.jpg)

四舍五入的取整并不是全局最优的，这只是让单个权重的误差最小了，但是如果多个权重同时往同一个方向取整，误差会累积到 activation 上，相反的，如果我们故意让某个权重反向取整，就可能让误差互相抵消掉

此时我们的优化目标不再是让量化权重最接近原始权重，而是让量化后的 activations 最接近原始 activations

### Quantization-Aware Training

![20261225-122826](./assets/mit65940-chapter-1/20261225-122826.jpg)

对于较大的模型，在量化后仍然可以保持较好的表现，但对于小模型，由于表征能力不足，量化后的表现可能会损失很多，我们可以使用量化感知训练来提高模型表现

![20261225-174205](./assets/mit65940-chapter-1/20261225-174205.jpg)

训练时维护一份全精度的 weights，然后经过一次量化和反量化，让 weights 被 clip 和 round，然后进行计算，因此称为 Fake Quantization，activation 同理

但其中有个问题，反向传播时，量化算子使用的 round 类似于阶梯，导数处处为 0，无法训练，因此使用直通估计器 Straight-Through Estimator，直接将量化算子作为恒等函数，把梯度传递过去

在整体完成训练后，推理时只使用量化后的 weights 和 activations

### Binary/Ternary Quantization

更激进的量化，使用 2 值/3 值量化

![20261227-152442](./assets/mit65940-chapter-1/20261227-152442.jpg)

将 weights 量化为 2 值，可以去除乘法

![20261227-152525](./assets/mit65940-chapter-1/20261227-152525.jpg)

有两种量化方法，第一种是确定性二值化，直接设定阈值判断，第二种是随机二值化，根据全局统计量或者输入数据的值来决定取值的概率，如右边的曲线所示，这样在-1 到 1 之间进行随机抽样的数学期望正好等于原值 r，但随机二值化需要生成随机数，成本更高，实际使用时还是用的确定性二值化

![20261227-152712](./assets/mit65940-chapter-1/20261227-152712.jpg)

Binary Weight Network，在把权重二值化后，还可以加上一个 scale，可以弥补精度损失

![20261227-153714](./assets/mit65940-chapter-1/20261227-153714.jpg)

如果把 weights 和 activations 都二值化，那么计算过程还能继续化简，可以使用 XNOR 来取代乘法，二者存在一个计算关系见右上角

![20261227-154815](./assets/mit65940-chapter-1/20261227-154815.jpg)

其中的求和实际上就是求单项结果中有多少个 1，我们可以使用更高效的 popcount 来取代，乘 2 也就是左移位

![20261227-155233](./assets/mit65940-chapter-1/20261227-155233.jpg)

三值量化和二值量化很相似，也有 scale，不同的是 TTQ 量化后的值 Wn 和 Wp 是可以被训练的，当然 scale 也可以被训练，这样精度更高

### Mixed-Precision Quantization

![20261227-161706](./assets/mit65940-chapter-1/20261227-161706.jpg)

之前在学习 pruning 时，我们说过不同层对于 pruning 的敏感度不同，那么在 quantization 中，不同层的 weights/activations 也对量化有不同的敏感度，类似的，我们也可以使用 RL 来自动搜索，同样也可以以 model size、latency、energy 等为不同目标来搜索

## Neural Architecture Search

神经网络的结构很多样，手工设计很难 scaling，我们可以使用 ML 来自动化的搜索

![20261230-154106](./assets/mit65940-chapter-1/20261230-154106.jpg)

NAS 的目标是在 Search Space 中找到我们感兴趣的目标下的最优网络结构

### Search Space

搜索空间定义了所有候选神经网络的集合，可以分为 Cell-level 和 Network-level，更好的搜索空间，才能带来更好的最终准确率

#### Cell-level

![20261230-161055](./assets/mit65940-chapter-1/20261230-161055.jpg)

Cell level 的思路是先定下宏观的架构，然后只搜索可以被复用的 cell，一般分为两种：Normal Cell 和 Reduction Cell

![20261230-160755](./assets/mit65940-chapter-1/20261230-160755.jpg)

然后我们可以使用一个 RNN 来搜索 Cell，这个 Cell 有 B 层，每层由 RNN 生成一个结构，这样看似很精简，但其实在很小的配置下就会产生大量的候选架构数量

#### Network-level

与 Cell level 相反，Network-level 通常使用 classic building block，然后搜索网络深度、输入分辨率、hidden state 宽度、kernel size 等等

![20261230-191824](./assets/mit65940-chapter-1/20261230-191824.jpg)

上面是 Auto-DeepLab 提出的拓扑连接，从左到右层数逐渐增加，从上到下下采样倍率逐渐增加，层数每向右增加 1，分辨率可以 2 倍上采样、保持不变、2 倍下采样，每一条路径都是一个候选的网络架构，这包含了此前人类专家手动设计的那些网络架构

### Design the Search Space

Search Space 的设计对于 NAS 的表现至关重要，以 MCUNet / TinyNAS 为例，MCU 不仅有手机常有的 Latency 限制和 Energy 限制，还存在非常严格的 Memory 限制

![20261230-213924](./assets/mit65940-chapter-1/20261230-213924.jpg)

相较于手机和 GPU，MCU 的 Memory 资源差距了 3-4 个数量级

![20261230-214439](./assets/mit65940-chapter-1/20261230-214439.jpg)

而在设计搜索空间时，如果对每一个候选搜索空间中的模型都训练一遍看准确率，那么算力开销会非常大，TinyNAS 提出使用 FLOPs 分布来估计模型能力，在满足内存约束的前提下，模型的 FLOPs 越高，说明 model capacity 越高，则模型更有可能达到更高的准确率

![20270101-131609](./assets/mit65940-chapter-1/20270101-131609.jpg)

关于 RegNet 和 MCUNet 的对比：

| **方法**   | **核心思路**                                                                                                         | **优点**                                                           | **缺点**                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| **RegNet** | 通过大量采样和统计学规律，逐步缩小范围，总结出通用的网络设计原则（如宽度随深度线性增长）。                           | 规律通用性强、可解释性好、设计出的空间简洁。                       | 采样和训练成本高；主要面向 GPU 等通用硬件，未针对极端内存受限设备做定制。 |
| **MCUNet** | 针对特定 MCU 的内存/闪存上限，直接用“满足约束下的平均 FLOPs”作为指标来挑选最优的搜索空间（如分辨率和宽度倍率组合）。 | **极度贴合硬件限制**；筛选空间时不需要真正训练模型，计算开销极低。 | 强绑定特定硬件配置，换一块不同内存大小的芯片就需要重新设计搜索空间。      |

### Search strategy

有了 Search Space 后，我们还需要确定 Search Strategy

![20270102-204133](./assets/mit65940-chapter-1/20270102-204133.jpg)

首先是最简单的 Grid Search，将搜索空间表示为各个超参数维度的笛卡尔积，然后遍历所有组合，分别从头训练

![20270102-204409](./assets/mit65940-chapter-1/20270102-204409.jpg)

然后是 Random Search，在整个搜索空间中进行随机采样，比 Grid Search 更高效

![20270102-210629](./assets/mit65940-chapter-1/20270102-210629.jpg)

还可以通过强化学习来搜索，我们把模型的架构设计作为一个序列决策问题，用一个 RNN Controller 来输出，将网络的 accuracy 作为 reward 来学习

![20270102-211743](./assets/mit65940-chapter-1/20270102-211743.jpg)

还有 Gradient Descent，将离散的架构选择转换为连续可微的优化问题

![20270102-212611](./assets/mit65940-chapter-1/20270102-212611.jpg)

最后是 Evolutionary search，模仿生物界的自然选择，维护一个候选架构的种群，通过不断迭代实现优胜劣汰：

1. Fitness Function：综合评估每个候选架构的准确率和效率（如延迟），淘汰不满足要求的模型
2. Mutation：对保留下来的架构做局部随机微调，例如增减某个 stage 的层数，或替换某一层的算子
3. Crossover：随机挑选两个优秀父代架构，逐层从两者中随机二选一，组合成新的子代架构

## Knowledge Distillation

## MCUNet

## TinyEngine and Parallel Processing
