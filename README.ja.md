[繁體中文](README.md) | [简体中文](README.zh-CN.md) | [English](README.en.md) | [日本語](README.ja.md)

[![docker-compose.yml をダウンロード](https://img.shields.io/badge/%E3%83%80%E3%82%A6%E3%83%B3%E3%83%AD%E3%83%BC%E3%83%89-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)

# Old iPad Photo Frame（古い iPad デジタルフォトフレーム）

引き出しに眠っている古い iPad をデジタルフォトフレームに：写真は
Synology Photos から自動再生され、表示する人物（顔認識）やアルバムは
iPad 上で選べます。時計・天気・夜間モード付き。
メモリの少ない古いタブレット向けに設計されています（iPad mini 1 / iOS 9 でも動作）。

> English summary: a tiny self-hosted photo frame for old iPads. Photos come
> from Synology Photos (people/albums selected on the iPad itself), resized
> server-side so a 512 MB iPad mini 1 survives. Clock, Open-Meteo weather,
> night mode. Python 3.12 + Pillow, one Docker container, LAN only.

## 機能

- **写真の取得元**：Synology Photos の個人スペース。人物やアルバムを選択可能。複数の NAS アカウントに対応（夫婦で1つずつなど）
- **iPad 上で設定**：画面をタップし、手順に沿って NAS に接続。タブで写真（人物／アルバムはサムネイルカードをタップして選択）、再生方法、天気の場所を設定
- **デバイスごとの設定**：mini と Air で異なる人物・異なる写真幅を表示可能
- **古いタブレットに優しい**：サーバー側で写真を 1024px に縮小してから送信。HEIC は自動で JPG に変換（pillow-heif が必要、Docker イメージに同梱）。フロントエンドは ES5、画像要素は1つだけ、定期的なページ再読み込みなし
- **時計＋天気**：無料の Open-Meteo 天気（API キー不要）。サーバー側で取得してキャッシュ
- **重複なしシャッフル**：shuffle-bag 方式で一巡するまで同じ写真を繰り返さない。再生済みサムネイルはキャッシュから削除され、次の5枚が固定サイズのバッファに補充されるため容量は増え続けない（上限 500MB が保険）
- **夜間モード**：設定した時間帯に自動で暗くなり、大きな時計だけを表示
- **セキュリティ**：管理パスワードで設定を保護、NAS のパスワードはログイン時に1回だけ使用し保存しない、コンテナは非 root・読み取り専用ファイルシステム。詳しくは [SECURITY.md](SECURITY.md) を参照

## 必要なもの

- Docker を24時間稼働できるマシン：Synology NAS、Raspberry Pi、ミニ PC など
- Synology Photos（人物は「人物」アルバムで名前付け済みであること。アルバムモードについては下記の制限を参照）
- 古い iPad（iOS 9 以降）または Web ページを開けるタブレット。サーバーと同じ LAN 内にあること

## インストール

プログラミングの知識は不要です。イメージはビルド済みなので、インストールは
イメージを pull して起動するだけ。ローカルでのビルドは不要です。

イメージ：`ghcr.io/mr-muyi-dong/old-ipad-photo-frame`

### 方法 A：Synology NAS（最も一般的）

1. このプロジェクトの `docker-compose.yml` ファイル1つをダウンロードします。

   [![docker-compose.yml をダウンロード](https://img.shields.io/badge/%E3%83%80%E3%82%A6%E3%83%B3%E3%83%AD%E3%83%BC%E3%83%89-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)
2. DSM で **File Station** を開き、`docker` フォルダの中に `photo-frame` フォルダを作成して `docker-compose.yml` をアップロードし、その中に空の `data` フォルダも作成します（ないと Bind mount failed エラーになります）。
3. **Container Manager → プロジェクト → 作成** を開きます：
   - プロジェクト名：`photo-frame`
   - パス：先ほど作成した `docker/photo-frame` フォルダを選択
   - ソース：「既存の docker-compose.yml を使用」を選択
4. ウィザードを進めます。「Web ポータル設定」のページでは Web Station を**有効にせず**、そのまま次へ進みます。
5. 完了後、イメージの pull と起動を待ちます（約1分）。プロジェクトのステータスが緑になれば成功です。
6. パソコンのブラウザで `http://<NAS IP>:18080` を開き、フォトフレーム画面が表示されればインストール完了です。

### 方法 B：一般的なパソコン／Raspberry Pi（Docker）

```bash
mkdir photo-frame && cd photo-frame
# docker-compose.yml をこのフォルダに入れる
docker compose up -d
```

### 初回設定（iPad 上で完了）

1. iPad と NAS を同じ Wi-Fi に接続し、Safari で `http://<NAS IP>:18080` を開きます。
2. Safari の共有ボタン（四角に上向き矢印）→ **ホーム画面に追加** → **追加**。以降はホーム画面の Muyi アイコンから起動すると、アドレスバーなしで全画面再生できます（Safari のタブで再生しないでください。アドレスバーが画面を占有します）。Android Chrome では右上のメニュー → **ホーム画面に追加**。設定を保存した後、画面でもこの手順を案内します。
3. 画面をタップし、画面の手順に従います。ステップ1：管理パスワードを設定（自分で決めてください。後で設定を変更するときに必要です）。
4. ステップ2：NAS に接続。アドレスに `http://<NAS IP>:5000` を入力し、DSM のアカウントとパスワードを入力します。パスワードはログイン時に1回だけ使用され、保存されません。家族のアカウントもある場合は、後で「アカウント」タブから追加できます。
5. ステップ3：設定メニューに入ります。タブは4つあります。「再生ソース」でサムネイルカードをタップして人物やアルバムを選択、「再生方法」で間隔や表示方法を調整、「天気の場所」で都市を選択、「アカウント」で NAS アカウントを管理。選択が終わったら下部の「設定を保存」を押すと再生が始まります。
6. iPad の設定 → 一般 → 自動ロック → **しない** に設定し、電源につないだまま置いておきます。

> 人物は先に Synology Photos の「人物」アルバムで名前付けしておかないと、
> 設定画面で選べません。2段階認証を有効にしたアカウントではログインできません。
> 専用アカウントを作成してください（Synology Photos の権限のみ）。

### アップデート

- Synology：プロジェクトを停止 → クリア → 作成 → 起動。新版イメージを自動で pull します。設定と写真キャッシュは `data/` フォルダにあるため削除されません。
- 一般的な Docker：`docker compose pull && docker compose up -d`

### よくある問題

| 症状 | 対処法 |
|---|---|
| Permission denied '/data/cache' | 古いイメージの問題です。最新イメージに更新してください（起動時に権限が自動修正されます） |
| ページが開けない | プロジェクトが緑（稼働中）か確認。iPad と NAS が同じ Wi-Fi か、IP と 18080 の入力ミスがないか確認 |
| 18080 が使用中 | `docker-compose.yml` の左側の数字を変更（例：`"18081:8080"`）し、URL も合わせて変更 |
| アカウント追加に失敗 | アドレスに `http://` と `:5000` が含まれているか確認。アカウントに2段階認証が設定されていないこと、そのアカウントに Synology Photos の権限があることを確認 |
| 人物リストが空 | 先に Synology Photos の「人物」アルバムで名前付けしてから、設定を開き直してください |
| しばらく再生するとホーム画面に戻る | 古い iPad のメモリ不足です。写真幅を 1024、間隔を30秒以上にし、他のアプリを閉じ、自動ロックを「しない」に設定 |
| mini が Wi-Fi に接続できない | iPad mini 1 は WPA3 に対応していません。ルーターに WPA2 の 2.4GHz SSID を用意してください |
| 天気が表示されない | NAS がインターネットに接続できるか確認。設定で都市を選んだら保存を押してください |
| セッション期限切れの表示 | そのアカウントを再追加すれば大丈夫です。設定は消えません |

AI アシスタントにインストールを任せる場合は、段階的なチェックポイントがある [AI-INSTALL.md](AI-INSTALL.md) を参照してください。

## 設定の説明

設定メニューは4つのタブに分かれています。変更したら下部の「設定を保存」を押してください：

| タブ | 内容 |
|---|---|
| 再生ソース | 人物／アルバムのサムネイルカード。タップで選択、再タップで解除。アカウントをまたいだ組み合わせも可能 |
| 再生方法 | 1枚あたりの表示時間（10秒／30秒／1分／5分またはカスタム）、全体表示／画面いっぱい、ランダム再生、時計のオン／オフ、写真サイズ（mini は 1024 推奨、Air は 1536 可）、夜間モードの時間 |
| 天気の場所 | 天気のオン／オフ、都市の選択または地名検索。座標は自動入力（デフォルトは台北） |
| アカウント | 接続済み NAS アカウントの表示／削除、家族アカウントの追加 |

## データとバックアップ

すべての状態は `./data/` にあります：`config.json`（設定、管理パスワードの
ハッシュ）、`sid-*.txt`（NAS ログインセッション、権限 600）、`cache/`
（縮小写真キャッシュ、上限はデフォルト 500MB、`CACHE_MAX_MB` で調整可能）。
バックアップは `data/` をコピーするだけです。`data/` を削除するとリセットされます。

## 既知の制限（正直な説明）

- **アルバム API は実機 NAS で未検証**：人物モードはテスト済みです。アルバム
  一覧には `SYNO.Foto.Browse.Album` を使用します。お使いの DSM バージョンが
  対応していない場合、アルバム欄は空になりますが、人物の再生には影響しません。
  テスト結果の報告を歓迎します。
- **HEIC**：Docker 版には変換用の pillow-heif が同梱されています。一部の CPU
  アーキテクチャでインストールできない場合、HEIC 写真はスキップされて log に
  記録され、それ以外の写真は通常どおり再生されます。
- **2段階認証アカウントではログイン不可**：DSM で専用アカウントを作成して
  ください（Synology Photos の権限のみ、2段階認証なし）。
- **ログインセッションは期限切れになります**：期限切れ時は設定画面で通知
  されます。アカウントを再追加してください。
- **個人スペースのみ対応**。Synology Photos の共有スペースには対応していません。
- **18080 ポートをインターネットに転送しないでください**。これは LAN 内の
  家電です。SECURITY.md を参照してください。

## 開発

```bash
pip install Pillow
python3 -m unittest discover -s tests -v
PORT=18080 DATA_DIR=./data python3 run.py   # http://127.0.0.1:18080
```

技術：Python 3.12 標準ライブラリ + Pillow（唯一の依存関係）、フロントエンドは
ネイティブ ES5、フレームワークなし、外部フォントやアセットなし。iOS 9 Safari で動作します。

## ライセンス

MIT。[LICENSE](LICENSE) を参照してください。

## アップデート方法

新バージョンが出たら、設定画面「アカウント」タブ下部のソフトウェアバージョンに通知が表示されます。Container Manager でプロジェクトを「停止」して「作成」し直すと、最新イメージが自動で取得されます。設定とアカウントは volume に保存されるため消えません。「削除」は押さないでください。
