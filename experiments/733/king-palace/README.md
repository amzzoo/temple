# 北方毗沙门天王宫

[须弥山资料](../../../docs/sutra/places/sumeru.md)。《长阿含经》卷十八七宝构件为参考。设计取一座，台基宽 22 米，四隅阁、银柱、金轮和青绿顶均为对比设计。未含人物。

[忉利天依据](../../../docs/sutra/places/trayastrimsa.md) · [尺度](../../../docs/sutra/scale.md) · [光影](../../../docs/sutra/light.md)。

保留上一级 kit.js，从 model.js 导入 build 和 views。调用 scene.add(build(THREE))，移除时调组的 userData.dispose()。坐标 Y 向上，米。views 各行依次是眼点、目标、垂直视角。相机 1120×700，眼高图为 1.18 米。

模型自身 22,004 三角形，3 次绘制。含共用代码 6929 字节。图片仅供比较。计数不含地坪、环境和可选的额外投影通道。

![front](front.jpg)
![eye](eye.jpg)
![side](side.jpg)
![detail](detail.jpg)
