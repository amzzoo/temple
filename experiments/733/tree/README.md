# 宝树

《长阿含经》卷二十金树银叶取材。琉璃花果为工作单指定的设计组合，树高约 10.7 米，非圆生树。build(THREE,true) 为远景版本。

[忉利天依据](../../../docs/sutra/places/trayastrimsa.md) · [尺度](../../../docs/sutra/scale.md) · [光影](../../../docs/sutra/light.md)。

保留上一级 kit.js，从 model.js 导入 build 和 views。调用 scene.add(build(THREE))，移除时调组的 userData.dispose()。坐标 Y 向上，米。views 各行依次是眼点、目标、垂直视角。相机 1120×700，眼高图为 1.18 米。

模型自身 6,986（远景 280） 三角形，3（远景 1） 次绘制。含共用代码 5680 字节。图片仅供比较。计数不含地坪、环境和可选的额外投影通道。

![front](front.jpg)
![eye](eye.jpg)
![side](side.jpg)
![detail](detail.jpg)
