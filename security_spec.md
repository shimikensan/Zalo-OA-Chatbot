# Security Specification — LUNA Nail & Hair Studio Firestore

## 1. Data Invariants
1. **Default-Deny Catch-All**: Mọi đường dẫn không được khai báo tường minh trong `firestore.rules` đều bị từ chối mặc định (`allow read, write: if false`).
2. **Verified Salon Authorization (No Blanket Reads)**: Dữ liệu khách hàng (`customers`), lịch hẹn (`appointments`), nhân sự (`staff`), dịch vụ (`services`) và cấu hình (`salon_settings`) chỉ cho phép quản trị viên đã xác thực email (`buocngoat2020@gmail.com` hoặc có mặt trong `/admins/{uid}`) hoặc nhân viên có vai trò hợp lệ trong `/users/{uid}` truy cập. Tài khoản Google lạ không có quyền đọc hay ghi dữ liệu tiệm (bảo vệ PII số điện thoại khách hàng).
3. **Self-Registration Role Guard**: Khi người dùng mới tự tạo hồ sơ `/users/{userId}`, `uid` phải khớp `request.auth.uid`, email phải đã xác thực (`email_verified == true`), và không được tự gán quyền `manager` (chỉ Admin mới cấp quyền `manager` hoặc thêm `/admins/{uid}`).
4. **Strict Payload Blueprints & Key Allowlists**: Mọi thao tác `create` và `update` đều qua hàm `isValid[Entity](incoming())`, kiểm tra `keys().hasAll(...)` + `keys().hasOnly(...)` và `affectedKeys().hasOnly(...)` để chặn các trường ẩn (shadow fields) và phình kích thước tài liệu.
5. **Path ID & Reference Integrity**: Mọi ID tài liệu đơn lẻ phải thỏa mãn `^[a-zA-Z0-9_-]+$` (`<= 128` ký tự). Tạo mới `appointments` phải kiểm tra sự tồn tại của `customerId`, `serviceId`, `staffId` tương ứng (hoặc cùng batch) và bảo toàn `createdAt == request.time`.
6. **Terminal State Locking**: Lịch hẹn đã ở trạng thái kết thúc (`completed` hoặc `cancelled`) không thể bị sửa bởi nhân viên thông thường (chỉ `isAdmin()` có quyền điều chỉnh ngoại lệ).

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: Khách chưa đăng nhập đọc `/customers/cus-01`.
2. **External Stranger Read PII**: Tài khoản Google đã xác thực nhưng không phải Admin/Staff đọc `/customers/cus-01`.
3. **Unverified Admin Email Spoof**: Tài khoản có `email == 'buocngoat2020@gmail.com'` nhưng `email_verified == false` ghi `/services/srv-1`.
4. **Self-Assigned Manager Escalation**: Người dùng tự tạo `/users/{uid}` với `role: "manager"`.
5. **Shadow Field Injection on Create**: Admin tạo `/services/srv-test` kèm trường lạ `isVerified: true`.
6. **Shadow Field Injection on Update**: Nhân viên cập nhật trạng thái lịch hẹn kèm trường ẩn `price: 0`.
7. **Path ID Poisoning**: Ghi tài liệu với ID dài 500 ký tự hoặc chứa ký tự đặc biệt `../admin`.
8. **Type & Size Poisoning**: Cập nhật `services.name` thành chuỗi 500 ký tự (vượt ngưỡng `maxLength: 120`) hoặc `price: -5000`.
9. **Client Timestamp Forgery**: Tạo `appointments` với `createdAt` tự bịa thay vì `request.time`.
10. **Immutable Field Tampering**: Sửa `createdAt` hoặc `customerId` khi cập nhật `appointments`.
11. **Terminal State Mutation**: Nhân viên thường sửa lịch hẹn đã `completed` về `booked`.
12. **Blanket List Query Scraping**: Người dùng không thuộc danh sách nhân sự gọi `list` trên `/appointments` hoặc `/customers`.
