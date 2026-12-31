# 重的算法最多用两条线，免得占住整台机器（要排在 numpy、numba 前面载入）
import os
for k in ('NUMBA_NUM_THREADS', 'OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'): os.environ.setdefault(k, '2')
