# Hina for DeepSeek Harness

给 DeepSeek Harness（`dsh`）做的空崎日奈主题与桌宠，两个独立插件放在同一个仓库里。

## 插件

| 包 | 说明 | 分类 |
| --- | --- | --- |
| [`dsh-hina-theme`](packages/dsh-hina-theme) | 薰衣草瓷感半透界面、梅墨正文、紫罗兰点缀；日奈壁纸在界面后面极慢漂移；开场格黑娜徽标动画；光环弧线；新会话 / 发送 / 关闭音效；循环 BGM | 主题 |
| [`dsh-hina-pet`](packages/dsh-hina-pet) | CH0230 咖啡馆待机立绘（运行时抠掉黑底）、九句原声语音、可拖动、双击休息、右键菜单含背景音乐开关 | 桌宠 |

![浅色主题](packages/dsh-hina-theme/assets/preview-light.png)

![深色主题](packages/dsh-hina-theme/assets/preview-dark.png)

![桌宠](packages/dsh-hina-pet/assets/pet-idle.jpg)

## 安装

两个插件都只依赖 DSH 自身，没有第三方运行时依赖；`lib/client.js` 已是构建产物，装完即可用。

**方式一：npm（推荐）**

```sh
dsh plugin --profile desktop add dsh-hina-theme
dsh plugin --profile desktop add dsh-hina-pet
```

「设置 → 插件 → 添加插件」里直接填包名 `dsh-hina-theme` / `dsh-hina-pet` 也可以。
包页：<https://www.npmjs.com/package/dsh-hina-theme> · <https://www.npmjs.com/package/dsh-hina-pet>

**方式二：GitHub Release 附件**

「设置 → 插件 → 添加插件」，粘贴对应包的附件地址：

```text
https://github.com/xzh123456-cmd/dsh-hina-plugins/releases/latest/download/dsh-hina-theme.tgz
https://github.com/xzh123456-cmd/dsh-hina-plugins/releases/latest/download/dsh-hina-pet.tgz
```

**方式三：手动装进 profile**

把包解压到 `<profile>\node_modules\<包名>\`，并在 profile 的 `package.json` 里同时登记
`dependencies` 与 `dsh.profile.bundles`，步骤见各包 README 的 Install 一节。

装完都需**完全退出 DSH 再启动**——客户端 bundle 只在启动时载入，刷新页面不会重新读取。
`--profile` 换成客户端实际使用的 profile。桌宠的「背景音乐」开关控制的是主题插件里的音乐，两个都装才有声音。

## 目录

```
packages/dsh-hina-theme/   主题：lib/ 构建产物 + locale + assets + tools/ 源码
packages/dsh-hina-pet/     桌宠：lib/ 构建产物 + locale + assets + tools/ 源码
```

`tools/` 里是生成 `lib/client.js` 的模板与构建脚本，媒体以 base64 内联在 bundle 里，所以安装时不跑构建。

## 素材

非官方同人作品，仅供学习交流，请勿商用。角色与立绘 © NEXON Games & Yostar（《蔚蓝档案》），
语音为游戏内原声，版权归原厂；格黑娜徽标按官方标志重绘。代码 MIT。
