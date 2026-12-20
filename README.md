# 分割GODAN（SplitGODAN）

縦持ちのスマートフォンから両手の親指でPCを操作するためのW2IN用入力パネルです。左に母音、右に子音を配置し、中央のトラックパッドには左右どちらの親指でも届くようにしました。配列は [VR-GODAN](https://github.com/AoneSenbongi/VR-GODAN) を参考にしています。

| 英字配列（ダーク） | 記号配列（ライト） |
| :---: | :---: |
| ![母音と子音の間にトラックパッドを置いた英字配列](docs/images/letters.png) | ![中央のパッドと上下の補助キーを固定した記号配列](docs/images/symbols.png) |

分割GODAN 0.1.17をスマートフォン幅のChromeで表示した例です。0.1.16では上下の機能キーの高さを保ち、中央の5段を短くして右端のズームバーを細くしました。パネル上に余白がある場合は、SWingRDPの分割比率で入力欄を小さくすると映像を広く表示できます。英字の表示は大文字です。入力時の大小はShiftとCaps Lockで切り替えます。下段の「記号」と「英字」で配列を切り替えます。

単体版は `python tools/build_compare.py SplitGODAN-AB.html` で生成します。横向きでは下段中央の無表記の左半分が左クリック、右半分が右クリックです。中央の画面を短くタップしても左クリックできます。↑は上段、↓は下段です。

![横向き単体版](docs/images/landscape-touch.png)

![横向きの操作テスト](docs/images/landscape.png)

0.1.19の横向き操作テストでは左に母音1列、右に子音2列を置き、中央下端の1段に機能キーを並べます。SWingRDP 1.3.1ではInput欄内の左右に配置されます。スマホの左右端にキーを置き、中央の映像をトラックパッドにする配置は、ブラウザーで godan-w2in/content/index.html を横向きに開くと操作テストできます。実RDPでこの配置を使うにはHost側の対応が必要です。

## SWingRDPで使う

1. [SplitGODAN-0.1.19-signed.w2in](./SplitGODAN-0.1.19-signed.w2in) を開き、Download raw file でスマートフォンに保存します。
2. [SWingRDP](https://github.com/KAKURITU-P/SWingRDP) のInput管理からファイルを追加します。Ed25519で署名した試作版です。キーボード、ポインター、スクロール、テキスト入力の権限を確認し、分割GODANを選びます。
3. SWingRDP 1.3.0-beta.4で端末側のズームを使う場合は、Input詳細の「SWingRDP独自拡張の権限」で表示の拡大・移動を承認します。更新時には再承認が必要です。

## 操作

| 操作 | 動作 |
| --- | --- |
| K → A → N → A | ローマ字のキー入力。Windowsの日本語IMEでSpaceを押して変換、Enterで確定 |
| Space | 英字配列ではWの左と下段左端のどちらでも変換・空白入力 |
| 文字キーをフリック | キーに表示された方向の文字を入力。下方向は数字 |
| 記号 | 記号ページに切り替え |
| 長押し | 文字・記号・Space・Backspace・矢印を450ミリ秒押すと、70ミリ秒間隔で連続入力。フリックしたまま保持すると、その方向の文字を繰り返します |
| Shiftを350ミリ秒以内に2回タップ | Caps Lockをオンにします。Capsを1回タップすると解除され、Shiftに戻ります。キー表示はパネルからの切り替えを反映し、PC側の状態とは同期しません |
| Shift・Ctrl・Alt | タップで次のキーまで有効。押しながら別のキーも操作可能 |
| パッドを指1本で操作 | 移動でカーソル操作、タップで左クリック |
| パッド下の左右ボタン | 左右クリック。押したまま別の指でドラッグ可能 |
| パッド左の帯 | 縦スクロール |
| 子音列の右側、画面右端のズームバー | 上に滑らせて拡大、下に滑らせて縮小。バーから指がはみ出しても離すまで操作できます |
| パッドでピンチ | 拡大・縮小 |
| 2本指ドラッグ | 通常時は縦スクロール、拡大中は表示範囲を移動 |
| Win | Windowsキーを送信 |

独自APIが使えない場合や権限が未承認の場合、ズーム操作は接続先のWindows拡大鏡にショートカットを送ります。

## 署名

署名鍵のSHA-256指紋は `4a3914c6a3b47805b4ff411b0a3bd1b15aa3d49c406f41e07b58c10ff242f039` です。SWingRDP 1.3.0-beta.4のPackageReaderで署名を検証しました。

[未署名版](./SplitGODAN-0.1.19.w2in)と署名版では、Runtimeが識別する発行元が変わります。移行時には権限の再承認が必要になる場合があります。SWingRDP 1.3.1では、署名版の導入後も未署名版0.1.9が選択されていました。接続画面のInput欄で「0.1.19 · 署名済み」を選んでください。下記のビルド手順では未署名版を生成します。

## 検証状況

0.1.13でEnterの幅を約15%広げました。0.1.12で長押しによる連続入力を追加しました。0.1.11でShiftのダブルタップに対応しました。0.1.10でWの左にSpaceを追加しました。0.1.9からSWingRDPの実験的な表示制御APIに対応しました。自動テストと模擬接続でのSDK呼び出しを確認済みです。Android実機で署名版0.1.13の導入と選択、必須4権限とローカルズーム権限の承認を確認しました。0.1.19の実機操作は未検証です。

旧版0.1.8ではSWingRDP 1.2.1の実RDP接続でWindows拡大鏡の表示範囲を左右に移動できました。[W2INの第三者Input動作報告](https://github.com/KAKURITU-P/W2In/blob/main/docs/33-third-party-execution-reports.md)にはGodanの実行例が記載されています。W2IN規格への適合性試験は未実施です。

## テストとビルド

Node.js、Python 3、Gitを使います。リポジトリのルートで実行してください。

~~~sh
node --test w2in-tests/input.test.cjs
git clone https://github.com/KAKURITU-P/W2In-Pads.git ../W2In-Pads
git -C ../W2In-Pads checkout b9c3c50c130c3ed85272f8f232cc2a036b936f90
python ../W2In-Pads/tools/build_w2in.py godan-w2in SplitGODAN-0.1.19.w2in
~~~

## ライセンス

[MIT License](LICENSE) © 2026 AoneSenbongi
