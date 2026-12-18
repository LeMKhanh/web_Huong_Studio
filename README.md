# Website Studio Hường

Trang giới thiệu tiệm, có chế độ quản trị để bấm bút chì sửa chữ và ảnh ngay trên trang. Mỗi lần bấm **Lưu tất cả**, nội dung được lưu vào GitHub và trang tự cập nhật sau vài phút.

- [Sửa nội dung hằng ngày](#sửa-nội-dung-hằng-ngày)
- [Chạy thử trên máy](#chạy-thử-trên-máy)
- [Đăng trang lên mạng, miễn phí](#đăng-trang-lên-mạng-miễn-phí)
- [Đổi mật khẩu](#đổi-mật-khẩu)
- [Khôi phục bản cũ](#khôi-phục-bản-cũ)
- [Khi gặp lỗi](#khi-gặp-lỗi)

## Sửa nội dung hằng ngày

1. Mở trang, kéo xuống cuối, bấm **Quản trị** rồi đăng nhập.
2. Trang hiện lại như bình thường, có thêm bút chì màu vàng.
   - **Sửa chữ:** bấm bút chì ở cuối dòng, sửa, bấm **Xong**.
   - **Đổi ảnh:** bấm **Đổi ảnh** dưới tấm ảnh, chọn ảnh, bấm **Xong**. Nhãn "Ảnh minh họa" tự mất.
   - **Giá:** bấm **Hiện giá** để nhập giá, hoặc **Đổi thành "Liên hệ báo giá"**.
   - **Thêm, xóa, đổi thứ tự:** dùng nút **＋ Thêm**, **Xóa**, **↑ ↓**.
   - **Link Facebook, TikTok, Google Maps:** nằm ở phần Liên hệ gần cuối trang.
3. Bấm **Lưu tất cả** ở thanh dưới màn hình. Sửa nhiều chỗ rồi lưu một lần là tốt nhất.
4. Khách thấy thay đổi sau khoảng vài phút. Xong việc thì bấm **Đăng xuất**.

Chỉ đăng ảnh của khách khi khách đồng ý, nhất là ảnh thẻ, hình thờ và ảnh trẻ em.

## Chạy thử trên máy

Cần cài [Node.js](https://nodejs.org) bản 22.23.4 trở lên. Mở cửa sổ dòng lệnh trong thư mục này rồi gõ:

```bash
npm install
npm run demo
```

Mở http://localhost:4321, đăng nhập bằng `admin` / `1`. Chế độ này dùng GitHub giả lập: sửa và lưu thoải mái, tắt đi là mất, không ảnh hưởng trang thật. Nhấn `Ctrl + C` để tắt.

## Đăng trang lên mạng, miễn phí

Làm một lần. Bạn cần tài khoản [GitHub](https://github.com) và tài khoản [Cloudflare](https://dash.cloudflare.com/sign-up) miễn phí.

### Bước 1. Đưa mã nguồn lên GitHub

1. Vào https://github.com/new, đặt tên `studio-huong`, chọn **Private**, không tích thêm ô nào, bấm **Create repository**.
2. Trong thư mục này, gõ các lệnh sau (thay `TEN-GITHUB` bằng tên tài khoản của bạn):

```bash
git add .
git commit -m "Trang web Studio Hường"
git remote add origin https://github.com/TEN-GITHUB/studio-huong.git
git push -u origin main
```

### Bước 2. Tạo token

Token là chìa khóa để trang web được lưu vào GitHub thay bạn.

1. Vào https://github.com/settings/personal-access-tokens/new
2. **Token name:** `Studio Huong`. **Expiration:** chọn thời hạn và ghi lại ngày hết hạn.
3. **Repository access:** chọn **Only select repositories**, chọn `studio-huong`.
4. **Permissions:** thêm **Contents**, chọn **Read and write**. Không cấp quyền nào khác.
5. Bấm **Generate token** và chép lại. GitHub chỉ cho xem một lần. Không gửi token cho ai.

### Bước 3. Đăng lần đầu

1. Chép file `.dev.vars.example` thành file mới tên `.secrets`, điền như sau:

| Dòng | Điền gì |
|---|---|
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | mật khẩu của bạn |
| `SESSION_SECRET` | chuỗi ngẫu nhiên, lấy bằng lệnh `openssl rand -hex 32` |
| `GITHUB_TOKEN` | token ở bước 2 |
| `GITHUB_REPO` | `TEN-GITHUB/studio-huong` |
| `GITHUB_BRANCH` | `main` |

> **Về mật khẩu:** mật khẩu `1` bị đoán ra ngay lần thử đầu tiên. Người lạ vào được có thể đổi số điện thoại của tiệm. Hãy đặt mật khẩu dài hơn trước khi đưa trang cho khách, ví dụ ghép bốn từ ngẫu nhiên.

2. Gõ:

```bash
npx cf auth login
npx cf deploy --secrets-file .secrets
```

3. Lệnh cuối in ra địa chỉ trang, dạng `https://web-huong-studio.TEN.workers.dev`. Mở thử và đăng nhập.
4. Xóa file `.secrets` khi trang đã chạy.

### Bước 4. Cho trang tự cập nhật sau mỗi lần lưu

Thiếu bước này thì nội dung vẫn lưu vào GitHub nhưng khách không thấy thay đổi.

1. Vào [Cloudflare, Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), chọn `web-huong-studio`.
2. **Settings**, **Builds**, **Connect**, chọn GitHub và repo `studio-huong`.
3. Điền:
   - **Git branch:** `main`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx cf deploy --prebuilt`
   - Không cần bật build cho nhánh khác.
4. Trong **Build variables and secrets**, thêm biến `SITE_URL` là địa chỉ trang ở bước 3. Nhờ vậy khi gửi link qua Zalo, Facebook sẽ hiện ảnh xem trước.
5. Vào trang, sửa thử một chữ và lưu. Vài phút sau mở bằng điện thoại khác để kiểm tra.

Sau này mua tên miền riêng thì thêm trong **Settings**, **Domains & Routes**, rồi sửa lại `SITE_URL`.

## Đổi mật khẩu

1. Vào Cloudflare, **Workers & Pages**, chọn `web-huong-studio`, **Settings**, **Variables and Secrets**.
2. Sửa `ADMIN_PASSWORD`, lưu và deploy.

Đổi xong, mọi máy đang đăng nhập đều bị đăng xuất. Không cần sửa code.

Token GitHub hết hạn thì làm lại bước 2, rồi sửa `GITHUB_TOKEN` ở cùng chỗ này.

## Khôi phục bản cũ

Mỗi lần lưu là một bản trong lịch sử GitHub, nên lỡ sửa sai vẫn lấy lại được cả chữ lẫn ảnh. Trong thư mục này, gõ:

```bash
git pull
git log --oneline
git revert MA-LAN-LUU
git push
```

`git log` liệt kê các lần lưu, mới nhất ở trên. Thay `MA-LAN-LUU` bằng mã ở đầu dòng của lần lưu muốn bỏ. Nếu cần bỏ nhiều lần lưu, làm từ lần mới nhất trở về trước.

Vì lịch sử giữ lại mọi thứ, ảnh đã xóa khỏi trang vẫn còn trong lịch sử GitHub. Đây là lý do nên để repo ở chế độ Private.

## Khi gặp lỗi

| Thông báo | Cách xử lý |
|---|---|
| Trang quản trị chưa được cài đặt xong | Thiếu tên đăng nhập, mật khẩu hoặc `SESSION_SECRET` (cần ít nhất 32 ký tự). Xem bước 3. |
| GitHub từ chối kết nối | Token hết hạn, thiếu quyền, hoặc `GITHUB_REPO` sai. Xem bước 2. |
| Nội dung vừa được thay đổi ở nơi khác | Bấm **Tải bản mới, giữ phần tôi đang sửa**, xem lại rồi lưu. |
| Ảnh đã lưu, đang chờ đăng lên | Bình thường, chờ vài phút. Nếu lâu hơn, xem **Deployments** trong Cloudflare có báo lỗi không. |
| Bạn thử nhiều lần quá | Chờ một phút rồi đăng nhập lại. |

## Dành cho người lập trình

Đọc [AGENT.md](AGENT.md) trước. Các lệnh: `npm run demo`, `npm test`, `npm run build`, `npm run check`. Kiểm tra deploy mà không đăng: `npx cf deploy --dry-run`.
