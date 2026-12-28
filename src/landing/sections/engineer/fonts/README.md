Fonts for the desktop on the laptop. They load with the Engineer section, and the `-ext` files only when a job uses one of their letters.

- **Inter** 4.1, from https://github.com/rsms/inter/releases/tag/v4.1. SIL Open Font License 1.1 without reserved names, so it may be made smaller and shared: `Inter-LICENSE.txt`.
- **JetBrains Mono**, extended Latin, from `@fontsource-variable/jetbrains-mono`. Same licence: `JetBrainsMono-LICENSE.txt`. The basic letters are the site's own `public/fonts/` file.

Both have the letters in `src/landing/content/letters.ts`. To make the Inter files again from `InterVariable.ttf`, with fonttools:

```sh
fonttools varLib.instancer InterVariable.ttf wght=500:700 opsz=14 -o inter.ttf
pyftsubset inter.ttf --flavor=woff2 --layout-features=kern,liga,calt,ccmp,locl,mark,mkmk --output-file=inter-latin.woff2 --unicodes=<the unicode-range in desktop.css>
```
