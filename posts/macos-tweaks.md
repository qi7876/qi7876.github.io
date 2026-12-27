---
title: macOS Tweaks
published: 2026-10-21
---

记录一些 macOS 上一些好用的小技巧。

关闭切换 IME 时的小弹窗：

```sh
defaults write kCFPreferencesAnyApplication TSMLanguageIndicatorEnabled -bool false
```

设置 Dock 的大小

```sh
defaults write com.apple.dock "tilesize" -int "36" && killall Dock
```

在 UI 中锁定/解锁 Dock 大小

```sh
defaults write com.apple.Dock size-immutable -bool true; killall Dock
defaults delete com.apple.Dock size-immutable; killall Dock
```
