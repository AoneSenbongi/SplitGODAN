# 分割GODAN（SplitGODAN）

縦持ちのスマートフォンから両手の親指でPCを操作するためのW2IN用入力パネルです。左に母音、右に子音を配置し、中央のトラックパッドには左右どちらの親指でも届くようにしました。配列は [VR-GODAN](https://github.com/AoneSenbongi/VR-GODAN) を参考にしています。

| 英字配列（ダーク） | 記号配列（ライト） |
| :---: | :---: |
| ![母音と子音の間にトラックパッドを置いた英字配列](docs/images/letters.png) | ![中央のパッドと上下の補助キーを固定した記号配列](docs/images/symbols.png) |

分割GODAN 0.1.17をスマートフォン幅のChromeで表示した例です。0.1.16では上下の機能キーの高さを保ち、中央の5段を短くして右端のズームバーを細くしました。パネル上に余白がある場合は、SWingRDPの分割比率で入力欄を小さくすると映像を広く表示できます。英字の表示は大文字です。入力時の大小はShiftとCaps Lockで切り替えます。下段の「記号」と「英字」で配列を切り替えます。

上段の歯車から英字キー，スクロール帯，ズーム帯の幅を調整できます。帯は個別に非表示にできます。二本指操作は引き続き使えます。縦と横の設定は別々です。任意権限 `storage.private` を許可すると設定を保存します。横向きのOverlay使用中は標準の140%まで広げられます。「適用」でキーと帯の幅に合わせて映像枠の余白をSWingRDPに送ります。Hostが余白の下限（左11%，右18%，上下各11%と端末別の最小幅）を設けるため，標準より細くしても映像枠が広がらない場合があります。映像の縦横比は変わりません。

時計とナビゲーションバーを隠すには，SWingRDPの設定で「接続中は全画面（Immersive）」をオンにします。

0.1.26は[Display Overlay API](https://github.com/KAKURITU-P/SWingRDP/blob/e0b5547/docs/display-overlay.md)対応Host向けです。Input管理で `swingrdp.display.overlay` を承認し，接続後にInputメニューで重ね表示を有効にしてください。ズームは別の任意権限です。旧Hostは未知の拡張権限を拒否するため，[署名版0.1.24](./SplitGODAN-0.1.24-signed.w2in)を使ってください。

0.1.26の横向き配列では左上がCtrl，左下がShiftです。右側は上段が↑・Win・BS・→，下段が↓・←・Enterです。中央の無表記の左右ボタンを押しながら、別の指でパッドを動かせます。短いタップは左クリックです。

![横向きの操作テスト](docs/images/landscape-touch.png)

SWingRDP 1.3.1ではこの配列全体がInput欄に収まり、中央は相対トラックパッドになります。映像は別の領域に表示されます。単体テスト版は `python tools/build_compare.py SplitGODAN-AB.html` で生成できます。


## SWingRDPで使う

1. [SplitGODAN-0.1.26-signed.w2in](./SplitGODAN-0.1.26-signed.w2in) を開き、Download raw file でスマートフォンに保存します。
2. [SWingRDP](https://github.com/KAKURITU-P/SWingRDP) のInput管理からファイルを追加します。Ed25519で署名した試作版です。キーボード、ポインター、スクロール、テキスト入力の権限を確認し、分割GODANを選びます。
3. 端末側のズームを使う場合は、Input詳細の「SWingRDP独自拡張の権限」で表示の拡大・移動を承認します。更新時には再承認が必要です。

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

[未署名版](./SplitGODAN-0.1.26.w2in)と署名版では、Runtimeが識別する発行元が変わります。移行時には権限の再承認が必要になる場合があります。接続画面のInput欄で「0.1.26 · 署名済み」を選んでください。下記のビルド手順では未署名版を生成します。

## 検証状況

0.1.13でEnterの幅を約15%広げました。0.1.12で長押しによる連続入力を追加しました。0.1.11でShiftのダブルタップに対応しました。0.1.10でWの左にSpaceを追加しました。0.1.9からSWingRDPの実験的な表示制御APIに対応しました。自動テストと模擬接続でのSDK呼び出しを確認済みです。Android実機で署名版0.1.13の導入と選択、必須4権限とローカルズーム権限の承認を確認しました。

### 0.1.25の実機検証

[SWingRDP 1.4.2-RC2の開発ブランチ](https://github.com/KAKURITU-P/SWingRDP/commit/e0b5547806f6d89bc413de7738db5f6341b8fe21)をローカルでビルドし，署名版0.1.25を使ってAndroid実機からTailscale経由でRDP接続しました。横向きの全画面表示でOverlayを有効にし，スクロール帯とズーム帯を両方75%に固定して英字キーの幅を変えました。

| 英字キーの幅 | 映像の表示枠（実測） |
| --- | --- |
| 80% | 1,624 × 846 px |
| 140% | 1,449 × 846 px |
| 80%に戻す | 1,624 × 846 px |

Androidのビュー階層で測った表示枠の寸法です。接続先の解像度は変更していません。

旧版0.1.8ではSWingRDP 1.2.1の実RDP接続でWindows拡大鏡の表示範囲を左右に移動できました。[W2INの第三者Input動作報告](https://github.com/KAKURITU-P/W2In/blob/main/docs/33-third-party-execution-reports.md)にはGodanの実行例が記載されています。W2IN規格への適合性試験は未実施です。

## テストとビルド

Node.js、Python 3、Gitを使います。リポジトリのルートで実行してください。

~~~sh
node --test w2in-tests/input.test.cjs
# Chrome，Playwright，指定コミット e0b5547 を含むSWingRDP作業ツリーが必要
node w2in-tests/layout.cjs
node w2in-tests/overlay.cjs ../SWingRDP
git clone https://github.com/KAKURITU-P/W2In-Pads.git ../W2In-Pads
git -C ../W2In-Pads checkout b9c3c50c130c3ed85272f8f232cc2a036b936f90
python ../W2In-Pads/tools/build_w2in.py godan-w2in SplitGODAN-0.1.26.w2in
~~~

## ライセンス

[MIT License](LICENSE) © 2026 AoneSenbongi
