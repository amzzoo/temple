# 第三方程序（原样复制，不改内容）

| 文件 | 来源 | 版本 | 授权 |
|---|---|---|---|
| `three.module.js`、`three.core.js` | npm 套件 `three` 的 `build/` | 0.187.0 | MIT（`three.LICENSE`） |

- 取得方式：`npm pack three@0.187.0`（npm 会核对套件的 integrity：`sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==`），从 `package/build/` 复制这两个文件。
- `test/vendor.test.js` 会检查每个文件的 SHA-256，文件被改动过测试就不通过。
- 升级：换成新版本的两个文件，更新这里的版本和 integrity，以及测试里的 SHA-256。
- 只有 3D 画面（`?scene=3d`）会载入它们。不经过外网 CDN（CSP 是 `script-src 'self'`）。
