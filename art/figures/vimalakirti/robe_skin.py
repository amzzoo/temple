# 衣外面看得到的身体：手（连前臂的下半）、脚（领口里是中衣）
import numpy as np
def faces(B, W, F, neck):
    q = W[F]; f = F[(q[:, :, 0] > .5).any(1) | (B[F][:, :, 1] < .36).all(1)]; use, f = np.unique(f, return_inverse=True); return use, f.reshape(-1, 3)
