# AGENT.md: Website Studio Hường

Tài liệu này là nguồn thông tin chính cho mọi AI agent hoặc lập trình viên làm việc trong repo. Đọc hết trước khi viết code.

## 1. Mục tiêu

Website giới thiệu Studio Hường, một hộ kinh doanh gia đình chuyên chụp ảnh, trang điểm và dịch vụ cưới hỏi.

- **Khách** xem trang công khai, không cần tài khoản. Việc quan trọng nhất là họ gọi điện hoặc nhắn Zalo cho tiệm.
- **Chủ tiệm** đăng nhập, bấm icon bút chì ngay trên trang để sửa chữ và ảnh. Nội dung được commit thẳng vào GitHub.
- Chủ tiệm không rành kỹ thuật và thường dùng điện thoại. Không bao giờ bắt họ sửa JSON, dùng Git hay đọc thông báo lỗi kỹ thuật.

## 2. Thông tin tiệm

| Mục | Nội dung |
|---|---|
| Tên | Studio Hường (tiệm Hường) |
| Địa chỉ hiện tại | 1246 Đại lộ Bình Dương, phường Chánh Hiệp, TP. Hồ Chí Minh |
| Địa chỉ cũ | 1246 Đại lộ Bình Dương, phường Định Hòa, TP. Thủ Dầu Một, Bình Dương |
| Giờ mở cửa | 7:00 đến 20:00 (chưa xác nhận ngày nghỉ) |
| Năm mở tiệm | 1997 |
| Số chính của tiệm | 0919 243 259 (trùng số của Lê Thành Long) |

Hiện cả hai địa chỉ, địa chỉ cũ ghi nhỏ hơn với nhãn "Địa chỉ cũ", vì nhiều khách vẫn tìm theo tên cũ.

### Người phụ trách

| Người | Phụ trách | Điện thoại / Zalo | Link |
|---|---|---|---|
| Lê Thành Long | Mọi dịch vụ chụp ảnh, rửa ảnh, Photoshop | 0919 243 259 | `tel:0919243259`, `https://zalo.me/0919243259` |
| Nguyễn Thị Hường | Trang điểm, cho thuê trang phục, mâm quả, trang trí gia tiên | 0376 152 799 | `tel:0376152799`, `https://zalo.me/0376152799` |

Nút Gọi và Zalo trong mỗi nhóm dịch vụ phải dẫn tới đúng người phụ trách.

### Dịch vụ

**Trọng tâm, hai mục nổi bật ngang nhau (Long):**
1. Chụp ảnh cưới
2. Chụp ảnh thẻ, rửa ảnh thẻ lấy liền

**Chụp ảnh và in ấn (Long):**
- Ảnh cổng tiệc cưới
- Rửa hình, album ngoại cảnh
- Hình gia đình
- Hình đi chơi, dã ngoại
- Hình thờ
- Photoshop chuyên nghiệp

**Trang điểm và trang phục (Hường):**
- Trang điểm cô dâu
- Cho thuê áo cưới
- Cho thuê áo dài làm sui
- Cho thuê áo dài bưng mâm quả
- Cho thuê áo vest

**Trang trí cưới hỏi (Hường):**
- Làm mâm quả theo yêu cầu
- Trang trí gia tiên cho tiệc cưới, đám hỏi

### Giá

Mỗi dịch vụ có ô giá, admin chọn một trong hai kiểu: **hiện giá** (chữ tự do, ví dụ "Từ ... đồng") hoặc **"Liên hệ báo giá"**. Chủ tiệm muốn hiện giá nhưng chưa cung cấp con số, nên ô chưa có giá tạm hiện "Liên hệ báo giá".

### Logo

Chữ "Hường" cách điệu kèm hình máy ảnh hoạt họa đơn giản, vẽ bằng SVG trong mã nguồn. Làm thêm bản chỉ có máy ảnh cho favicon. Admin có thể thay bằng ảnh logo khác.

### Thông tin chưa có

- Link Facebook, TikTok, Google Maps: chừa sẵn ba ô để admin điền.
- Bảng giá cụ thể và ngày nghỉ trong tuần.

**Không được bịa** các thông tin này, cũng không bịa đánh giá của khách hay số cặp đôi đã phục vụ. Trường trống thì ẩn với khách; admin thấy ô "Chưa có, bấm để thêm". Khi chưa có link Google Maps, nút chỉ đường mở tìm kiếm Google Maps theo địa chỉ.

## 3. Công nghệ

- **Astro + TypeScript** (strict), trang công khai xuất HTML tĩnh.
- **Tailwind CSS**.
- **Chi phí 0 đồng:** chỉ dùng gói miễn phí của Cloudflare và GitHub, địa chỉ miễn phí dạng `*.workers.dev`. URL trang đặt ở một biến cấu hình để sau này gắn tên miền riêng dễ dàng.
- **Cloudflare Workers** qua `@astrojs/cloudflare` cho hosting và các API `/api/admin/*`. Kết nối repo GitHub để mỗi commit vào `main` tự build và deploy.
- **GitHub REST API** để lưu nội dung và ảnh. Không dùng database.
- Trình chỉnh sửa viết bằng TypeScript thuần, chỉ tải khi admin đã đăng nhập.

Kiểm tra tài liệu chính thức của phiên bản đang cài trước khi cấu hình Astro và Cloudflare. Không thêm thư viện nếu vài dòng code làm được.

## 4. Cấu trúc thư mục

```text
content/site.json         Toàn bộ chữ, số điện thoại, địa chỉ, đường dẫn ảnh
public/uploads/           Ảnh do admin tải lên
public/placeholder/       Ảnh minh họa tạm và nguồn ảnh
src/pages/index.astro     Trang chủ
src/pages/admin.astro     Trang đăng nhập
src/pages/api/admin/      Cửa vào API, chuyển cho src/lib/api.ts
src/components/page.ts    Toàn bộ giao diện trang chủ, dùng chung cho trang tĩnh và trình chỉnh sửa
src/components/html.ts    Hàm tạo HTML tự escape, ô chữ và ảnh sửa được
src/editor/               Mã chỉnh sửa, chỉ tải cho admin
src/lib/content.ts        Schema và hàm đọc nội dung
src/lib/github.ts         Nơi duy nhất gọi GitHub API
src/lib/auth.ts           Đăng nhập và phiên
src/lib/api.ts            Xử lý các API quản trị
src/lib/fields.ts         Quy tắc nhập liệu dùng chung cho trình duyệt và server
src/lib/public.ts         JavaScript cho khách
tests/                    Test tự động và GitHub giả lập
scripts/demo.ts           Chạy thử với GitHub giả lập
cloudflare.config.ts      Cấu hình Worker (adapter v15 dùng CLI `cf`, không dùng wrangler)
```

Mọi nội dung hiển thị phải nằm trong `content/site.json`, không viết cứng trong component. Số điện thoại và địa chỉ chỉ khai báo một lần, mọi nơi khác dùng lại.

## 5. Trang công khai

Một trang chính, theo thứ tự:

1. **Đầu trang:** tên tiệm, menu, nút gọi.
2. **Hero:** ảnh cưới lớn, câu giới thiệu ngắn, nút "Gọi ngay" và "Nhắn Zalo".
3. **Dịch vụ trọng tâm:** ảnh cưới và ảnh thẻ lấy liền.
4. **Các dịch vụ khác:** theo ba nhóm ở mục 2.
5. **Thư viện ảnh:** lọc theo loại, bấm để xem lớn.
6. **Giới thiệu tiệm:** hoạt động từ năm 1997, thẻ giới thiệu Long và Hường kèm việc phụ trách và nút liên hệ riêng.
7. **Liên hệ:** hai địa chỉ, giờ mở cửa, điện thoại và Zalo của từng người, nút chỉ đường, Facebook, TikTok.
8. **Chân trang:** có link "Quản trị" nhỏ dẫn tới `/admin`.

Trên điện thoại có thanh cố định dưới màn hình với nút Gọi và Zalo. Bấm vào thì chọn "Chụp ảnh: Long" hoặc "Trang điểm, trang phục, trang trí: Hường". Nút ở hero cũng vậy.

### Giao diện

- Thiết kế cho điện thoại trước, kiểm tra ở 360px, 768px và 1280px.
- Ấm áp, trang nhã, để ảnh làm chủ đạo. Tránh hiệu ứng rườm rà.
- Font phải hiển thị đúng đầy đủ dấu tiếng Việt, tự host.
- Chữ nội dung tối thiểu 16px, nút bấm tối thiểu 44x44px, độ tương phản đạt WCAG AA.
- Chủ tiệm sẽ gắn ảnh thật sau. Trước mắt dùng ảnh tạm từ nguồn cho phép dùng thương mại miễn phí như Unsplash hoặc Pexels, không lấy từ Google Images hay trang của studio khác.
- Tải ảnh tạm về `public/placeholder/`, ghi link nguồn và tác giả trong `public/placeholder/CREDITS.md`. Mỗi ảnh có nhãn nhỏ "Ảnh minh họa"; nhãn tự mất khi admin thay ảnh thật.
- Không dùng ảnh người lạ cho thẻ giới thiệu Long và Hường, hay cho mục hình thờ; dùng hình vẽ đơn giản. Không tìm được ảnh phù hợp thì dùng khung "Ảnh đang cập nhật".

### SEO

Có title, description, Open Graph, sitemap, `robots.txt`, dữ liệu JSON-LD `LocalBusiness` (chỉ khai báo giờ mở cửa theo ngày khi đã biết ngày nghỉ). Nội dung nhắm tới người tìm "chụp ảnh cưới Bình Dương", "ảnh thẻ lấy liền Thủ Dầu Một", "ảnh thẻ Chánh Hiệp", viết tự nhiên, không nhồi từ khóa. `/admin` đặt `noindex`.

## 6. Chế độ quản trị

### Cách dùng

1. Vào `/admin`, nhập tên đăng nhập và mật khẩu.
2. Quay về trang chủ. Trang nhìn y như khách thấy, thêm icon bút chì:
   - cuối mỗi dòng chữ hoặc thông tin sửa được;
   - dưới mỗi tấm ảnh.
3. Bấm bút chì ở chữ: sửa tại chỗ, có nút Xong và Hủy.
4. Bấm bút chì ở ảnh: chọn ảnh mới, xem trước, sửa mô tả ảnh.
5. Dịch vụ và thư viện ảnh có thêm nút thêm, xóa (hỏi lại trước khi xóa), đổi thứ tự.
6. Thanh dưới màn hình hiện "Có N thay đổi chưa lưu", nút **Lưu tất cả** và **Bỏ thay đổi**. Cảnh báo nếu rời trang khi chưa lưu.
7. Lưu xong báo: "Đã lưu. Khách sẽ thấy thay đổi sau khoảng vài phút."
8. Có nút Đăng xuất.

Khách chưa đăng nhập không được thấy bút chì và không tải mã của trình chỉnh sửa.

### Cách lưu vào GitHub

- Phần tử sửa được gắn `data-edit="contact.phone"`, trỏ tới khóa trong `site.json`.
- Khi vào chế độ sửa, tải `site.json` mới nhất từ GitHub, vì trang tĩnh có thể chưa build xong lần lưu trước.
- Ảnh được trình duyệt thu nhỏ về tối đa 2000px cạnh dài, chuyển WebP (không hỗ trợ thì JPEG) và bỏ metadata, gồm vị trí GPS, trước khi gửi.
- Mỗi ảnh gửi bằng một request riêng để tạo Git blob. Sau đó một request cuối tạo **một commit duy nhất** chứa JSON và mọi ảnh, qua Git Data API. Gộp lại để không build nhiều lần.
- Tên file ảnh do server tạo, không dùng tên người dùng gửi lên.
- Nếu `main` đã đổi kể từ lúc tải nội dung, trả 409, giữ nguyên thay đổi đang nhập và mời tải lại. Không bao giờ force push.
- Lỗi mạng hoặc GitHub: giữ nguyên thay đổi chưa lưu, báo bằng tiếng Việt dễ hiểu, có nút Thử lại.
- Thông điệp commit: `content: cập nhật từ trang quản trị`.

### API

| Đường dẫn | Việc |
|---|---|
| `POST /api/admin/login` | Đăng nhập |
| `POST /api/admin/logout` | Đăng xuất |
| `GET /api/admin/session` | Kiểm tra phiên |
| `GET /api/admin/content` | Lấy nội dung mới nhất và SHA của commit |
| `POST /api/admin/image` | Tạo blob cho một ảnh |
| `POST /api/admin/save` | Tạo commit |

## 7. Bảo mật

Biến môi trường:

| Tên | Giá trị |
|---|---|
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | Chủ tiệm chọn `1` |
| `SESSION_SECRET` | Chuỗi ngẫu nhiên ít nhất 32 byte |
| `GITHUB_TOKEN` | Fine-grained token, chỉ repo này, quyền Contents: Read and write |
| `GITHUB_REPO` | `owner/ten-repo` |
| `GITHUB_BRANCH` | `main` |

Quy tắc bắt buộc:

- `ADMIN_PASSWORD`, `SESSION_SECRET` và `GITHUB_TOKEN` chỉ nằm trong Cloudflare secrets và file local đã được gitignore. Không commit, không ghi log, không đưa vào mã chạy trên trình duyệt. Repo chỉ có file mẫu với giá trị trống.
- Kiểm tra đăng nhập trên server. Không bao giờ chỉ kiểm tra bằng JavaScript phía trình duyệt.
- Phiên dùng cookie ký HMAC, `HttpOnly`, `Secure`, `SameSite=Strict`, hết hạn sau 7 ngày. Đổi mật khẩu phải làm phiên cũ mất hiệu lực.
- Mọi API quản trị, trừ đăng nhập, đều kiểm tra phiên. Request POST kiểm tra thêm `Origin`.
- Giới hạn số lần đăng nhập sai theo IP.
- Server kiểm tra `site.json` theo schema và chỉ cho ghi `content/site.json` và `public/uploads/*`. Trình duyệt không được tự chỉ định đường dẫn khác.
- Ảnh chỉ nhận JPEG, PNG, WebP, kiểm tra chữ ký file, tối đa 5 MB sau khi nén. Không nhận SVG.
- Nội dung là chữ thuần, hiển thị có escape, không chèn HTML. Link chỉ nhận `https:`; link gọi điện tạo từ số điện thoại đã kiểm tra.

**Rủi ro đã biết:** mật khẩu `1` đoán được ngay lần đầu, nên giới hạn số lần sai không bảo vệ được. Mật khẩu phải đổi được chỉ bằng cách sửa `ADMIN_PASSWORD`, không cần sửa code. Nhắc chủ tiệm đổi trước khi công khai trang, nhưng không tự ý đổi thay họ.

**Quyền riêng tư:** nên để repo private. Chỉ đăng ảnh khách khi khách đồng ý, nhất là ảnh thẻ, hình thờ và ảnh trẻ em. Xóa ảnh trên trang không xóa ảnh khỏi lịch sử Git.

## 8. Quy ước làm việc

- Giao diện, thông báo và hướng dẫn cho chủ tiệm viết bằng tiếng Việt có dấu. Tên biến và hàm viết bằng tiếng Anh.
- Trước khi sửa, `git pull`, vì admin có thể vừa commit từ trang web.
- Không ghi đè nội dung hoặc ảnh chủ tiệm đã sửa trong `content/` và `public/uploads/`, trừ khi được yêu cầu.
- Đổi schema thì phải đọc được nội dung cũ.
- Hỏi trước khi push, deploy, tạo dịch vụ ngoài, mua tên miền hoặc xóa dữ liệu.
- Báo đúng kết quả: phần nào chưa kiểm tra được vì thiếu token hoặc tài khoản thì nói rõ.

## 9. Tiêu chí hoàn thành

Đã kiểm tra ngày 17/12/2026 trên máy, với GitHub giả lập. Chưa thử với GitHub và Cloudflare thật.

- [x] `npm run build` và kiểm tra kiểu không có lỗi.
- [x] Đủ dịch vụ và thông tin ở mục 2, đúng chính tả.
- [x] Nút gọi, Zalo, chỉ đường chạy đúng trên điện thoại và đúng người phụ trách.
- [x] Admin đổi được từng dịch vụ giữa hiện giá và "Liên hệ báo giá", điền được ba link.
- [x] Mọi ảnh tạm có nguồn trong `CREDITS.md` và nhãn "Ảnh minh họa".
- [x] Khách không thấy bút chì; gọi API quản trị khi chưa đăng nhập trả 401.
- [x] Sửa một dòng chữ và hai ảnh rồi lưu chỉ tạo đúng một commit.
- [x] Hai phiên cùng sửa: phiên lưu sau nhận cảnh báo, không ghi đè.
- [x] Mất mạng khi lưu không làm mất nội dung đang nhập.
- [x] Test tự động cho đăng nhập, kiểm tra schema, giới hạn đường dẫn và xung đột; GitHub API được giả lập.
- [x] Không có token hay mật khẩu trong mã nguồn và gói JavaScript gửi tới trình duyệt.
- [x] Lighthouse trên điện thoại: Performance, Accessibility và SEO từ 90 trở lên.
- [x] `README.md` có hướng dẫn tiếng Việt từng bước: chạy thử, tạo token, deploy, đổi mật khẩu, khôi phục bản cũ.
