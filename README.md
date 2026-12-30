# Tùm Lum – Tiện ích gia đình (BradApp)

Ứng dụng PWA tổng hợp (không cần bước build, chạy trực tiếp trên GitHub Pages) làm giao diện chung cho các tiện ích gia đình. Các nguồn dữ liệu nằm ở từng repo riêng và kết nối qua JSON (CORS), giúp:

- **Không cần cài lại PWA** trên điện thoại mỗi khi cập nhật tính năng mới.
- **Không làm rối lịch sử commit** bởi các bot tự động cập nhật dữ liệu mỗi 30 phút.
- **Dễ dàng mở rộng** thêm tiện ích mới sau này.

## Tiện ích đang tích hợp
- **Lịch cúp điện**: đọc dữ liệu trực tiếp từ [`dar48305-design/Lichcupdientanan`](https://github.com/dar48305-design/Lichcupdientanan) (`https://dar48305-design.github.io/Lichcupdientanan/data.json`), giữ nguyên cấu hình khu vực và thông báo `ntfy.sh`.

## Cấu trúc thư mục
```text
├── index.html               # Khung ứng dụng chính
├── manifest.webmanifest     # Cấu hình cài PWA (tên, icon, start_url cố định)
├── sw.js                    # Service Worker ưu tiên tải mạng mới nhất (network-first)
├── version.json             # Số phiên bản để thông báo cập nhật ngay trong app
├── icons/                   # Bộ icon Android / iPhone
├── css/app.css              # Hệ thống giao diện (sáng/tối, hỗ trợ cỡ chữ lớn)
└── js/
    ├── config.js            # Khai báo tên app và danh sách module
    ├── app.js               # Điều phối giao diện & thanh điều hướng
    ├── router.js            # Điều hướng hash (#/, #/cup-dien, #/settings)
    ├── store.js             # Lưu cấu hình cục bộ an toàn
    ├── updater.js           # Kiểm tra bản mới & gợi ý cài PWA
    └── modules/
        ├── home.js          # Trang chủ tổng quan
        ├── cupdien.js       # Tiện ích Lịch cúp điện
        └── settings.js      # Cài đặt hiển thị, cập nhật & nguồn dữ liệu
```

## Bật GitHub Pages (chỉ làm 1 lần)
1. Vào repo **BradApp** → **Settings** → **Pages**.
2. Ở mục **Build and deployment** → **Source**: chọn **Deploy from a branch**.
3. Chọn branch `main` và thư mục `/ (root)` → bấm **Save**.
4. Mở đường dẫn `https://dar48305-design.github.io/BradApp/` trên điện thoại và thêm vào màn hình chính.

## Khi cập nhật phiên bản mới
1. Sửa code trong `js/` hoặc `css/`.
2. Tăng số `version` trong `version.json`, `js/config.js` và `CACHE_NAME` trong `sw.js`.
3. Push lên `main` — người nhà mở app sẽ tự thấy thanh **"Đã có phiên bản mới · Cập nhật"** mà không cần gỡ hay cài lại PWA.

## Cách gắn thêm tiện ích từ repo khác
1. Đảm bảo repo dữ liệu xuất file JSON công khai qua GitHub Pages (có header CORS `*` sẵn).
2. Tạo file module mới trong `js/modules/<ten>.js`.
3. Thêm 1 mục mới vào `APP_CONFIG.modules` trong `js/config.js` và đăng ký route tương ứng trong `js/app.js`.
