# MASTER BUILD PROMPT: MARKET FRENZY (CUỘC CHIẾN CHỢ BÚA) — FULL-STACK REAL-TIME WEB SIMULATION GAME

## 1. VAI TRÒ & MỤC TIÊU DỰ ÁN
Bạn là Senior Full-Stack Game Architect & EdTech Engineer. Hãy thiết kế, lập trình và kiểm thử hoàn chỉnh ứng dụng web multiplayer thời gian thực mang tên **Market Frenzy (Cuộc Chiến Chợ Búa)** — một trò chơi mô phỏng chợ ẩm thực Việt Nam phục vụ giảng dạy đại học về Kinh tế học, Định giá, Cung – Cầu, Hành vi người tiêu dùng, Khoa học cảm quan thực phẩm, Hiệu ứng đóng khung (Framing), Kế toán giá vốn tồn kho (Inventory Costing) và Học tập trải nghiệm (Kolb's Cycle).

Ứng dụng phải chạy mượt trên cả **máy chiếu lớp học (Host Dashboard)** và **điện thoại sinh viên (Mobile-first Player UI)**, đồng bộ trạng thái thời gian thực (real-time) cho nhiều người chơi trong cùng một phòng.

---

## 2. KIẾN TRÚC KỸ THUẬT & STACK ĐỀ XUẤT
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Lucide Icons + Recharts (vẽ đồ thị cung – cầu, biểu đồ lợi nhuận & phân tích debrief).
- **Backend & Real-time:** Node.js + Express + Socket.IO + TypeScript (lưu state phòng chơi trong bộ nhớ + tùy chọn lưu SQLite/JSON log để xuất dữ liệu nghiên cứu, chạy được ngay lập tức bằng 1 lệnh mà không cần cấu hình API key bên ngoài).
- **Ngôn ngữ giao diện:** Hỗ trợ chuyển đổi song ngữ **English (mặc định chuẩn theo tài liệu) / Tiếng Việt** ngay trên thanh header.
- **Phong cách UI/UX:** Lấy cảm hứng từ **chợ ẩm thực Việt Nam vẽ màu nước (Vietnamese Market Watercolor & Editorial)**:
  - Nền giấy kem ấm (`#F7F3EA`), viền mái hiên chợ đỏ trắng, đỏ đất (`#A62626`), xanh lá chợ (`#2D6A4F`), vàng đèn lồng (`#D99B26`), xanh bảng phấn (`#2B463C`) cho bảng giá Supplier.
  - Thang màu trực quan (**Colour levels**): nhạt → đậm biểu thị mức độ ít → nhiều; mũi tên đỏ hướng lên (↗ tăng), mũi tên xanh hướng xuống (↘ giảm).
  - Thiết kế **Mobile-first** cho màn hình người chơi (nút bấm to, thao tác nhanh khi trả giá) và **Projector-friendly** cho màn hình Host.

---

## 3. VAI TRÒ & CƠ CHẾ PHÒNG CHƠI (MULTIPLAYER & SHARED STATE)
Hệ thống gồm **3 vai trò người dùng** tương tác với **2 thực thể tự động (Supplier & Diner)**:
1. **Host (Giảng viên / Điều phối viên):**
   - Tạo phòng (sinh Room Code 6 ký tự + link tham gia nhanh), chia/duyệt đội (**Seller Teams** và **Restaurant Teams**).
   - Toàn quyền cấu hình thông số trước khi bắt đầu (**Host Tuning Panel**): dải giá nguyên liệu, hệ số `menu_markup`, thời lượng từng giai đoạn, bật/tắt sự kiện, chọn phương pháp tính giá vốn (`FIFO` mặc định / `LIFO` / `Weighted Average` — khóa từ vòng 1), tinh chỉnh hồ sơ thực khách và phản ứng bày trí.
   - Điều khiển vòng chơi trực tiếp: **Play / Pause đồng hồ, +30s / +60s, Skip giai đoạn, Sang vòng tiếp theo**.
   - Quyền xem **Ma trận ẩn (Hidden Host View)** (WTP từng món của 10 khách, phản ứng bày trí, sổ cái từng đội) và màn hình **Debrief (Tổng kết khoa học)**.
   - Có chế độ **Demo / Solo Test Mode** (nút "Spawn Bot Teams" để tạo nhanh các đội Seller/Restaurant giả lập giúp test toàn bộ vòng chơi trên 1 máy).
2. **Seller Teams (Đội Tiểu thương / Nhà buôn):**
   - Nhập nguyên liệu giá sỉ từ **Supplier** (vòng 2 trở đi), quản lý kho, đăng bán lên **Chợ B2B** kèm tùy chọn **Khuyến mãi / Đóng khung (Framing)**, và trả giá trực tiếp với các đội Restaurant.
3. **Restaurant Teams (Đội Nhà hàng / Quán ăn):**
   - Phân tích hồ sơ thực khách & sự kiện thị trường, trả giá mua nguyên liệu từ các Seller trên chợ B2B, nấu món theo đúng công thức, chọn **1 trong 3 kiểu bày trí (Plating)**, đặt giá bán menu và phục vụ thực khách.

**Quy tắc đồng bộ đội (BẮT BUỘC):**
- Nhiều điện thoại có thể cùng đăng nhập vào chung 1 Team.
- Mọi thành viên trong cùng một đội **dùng chung 1 Ví tiền (Shared Wallet) và 1 Kho hàng (Shared Stock Room)** cập nhật real-time (có xử lý transaction lock trên server để không bị lỗi âm tiền/âm kho khi 2 thành viên bấm cùng lúc).
- Tiền chỉ thực sự di chuyển khi hai bên xác nhận chốt giá giao dịch.

---

## 4. VÒNG LẶP 7 NHỊP MỖI VÒNG CHƠI (ONE ROUND = SEVEN BEATS)
Mỗi vòng chơi đi tuần tự qua **7 giai đoạn** (mặc định ~15–19 phút, Host chỉnh được):
1. `WHOLESALE` (**180s**): Seller nhập hàng sỉ từ Supplier theo bảng giá vòng hiện tại.
   - **QUY TẮC ĐẶC BIỆT VÒNG 1:** Vòng 1 **bỏ qua** `WHOLESALE`. Mỗi đội Seller bắt đầu với một lượng **Opening Stock** (tồn kho đầu kỳ) có tổng giá trị bằng nhau, được chia ngẫu nhiên có trọng số theo giá trị nguyên liệu và tần suất xuất hiện trong công thức (nhóm rẻ & hay dùng như `Fresh herbs`, `Garlic` dồi dào; `Rice paper` khan hiếm).
2. `AWAITING_DINER` (**60s**): Mọi người chuẩn bị. Server công bố **1 Sự kiện thị trường (Market Event)** (ngẫu nhiên xác suất đều trong các sự kiện đang bật, **không bao giờ lặp lại 2 vòng liên tiếp**) và công bố **1 Thực khách (Diner)** bước vào chợ.
3. `STRATEGY` (**180s**): Các đội đọc 4 manh mối công khai của Thực khách (khẩu vị, thu nhập, ghi chú y tế, tiểu sử 3 phần) + phân tích tác động của Sự kiện để lập kế hoạch giá và chọn món.
4. `B2B_MARKET` (**420s**):
   - Seller đăng các gói hàng (listings) kèm giá niêm yết và tùy chọn **Promotion / Framing**.
   - Restaurant có thể **Mua ngay (Buy at list)** hoặc gửi **Đề nghị trả giá (Haggle / Counter-offer)** theo thời gian thực. Seller có thể Chấp nhận / Từ chối / Trả giá ngược. Khi chốt đơn: tiền chuyển từ Restaurant → Seller, hàng chuyển từ Lot Book của Seller → Lot Book của Restaurant.
5. `COOKING` (**180s**): Restaurant chọn món để nấu theo đúng công thức. Hệ thống kiểm tra đủ nguyên liệu, trừ kho theo phương pháp kế toán đã chọn (`FIFO` / `LIFO` / `Weighted Average`) và ghi nhận chính xác **COGS (Giá vốn hàng bán)** cho từng đĩa món ăn.
6. `SERVING` (**60s**): Với món đã nấu, Restaurant chọn **1 trong 3 kiểu bày trí** (`Rustic`, `Harmonious`, `Refined`), đặt **Giá bán menu (Asking Price)** và gửi lên bàn phục vụ.
7. `JUDGING` (**30s**) → chuyển sang `DEBRIEF`:
   - Thực khách đánh giá món của từng Restaurant theo công thức ẩn, quyết định **Mua (✓)**, **Từ chối do không hợp khẩu vị/chế độ ăn (X)**, hoặc **Bỏ đi do quá đắt (!)**; đồng thời chấm **Điểm hài lòng / Xếp hạng (Ranking)**.
   - Hiển thị kết quả vòng, sổ cái đội (Ledger), phản ứng thực khách và mở màn hình **Host Debrief**.

---

## 5. DỮ LIỆU GỐC & CÁC CÔNG THỨC KHOA HỌC BẮT BUỘC (IN THE CODE)

### 5.1. 10 Nguyên liệu & Bảng giá Supplier (4 bậc chi phí)
Tất cả giá minh họa tính bằng đơn vị đô la trong game (`$`), Host tùy chỉnh được dải giá `[min, max]`:
| Nguyên liệu | Cấp chi phí (1–4 vạch) | Giá sỉ điển hình mặc định (`typical`) | Dải giá mặc định (`price band`) |
| :--- | :---: | :---: | :---: |
| `Rice paper` (Bánh tráng) | 1 vạch | `$1` | `$0.5 – $1.5` |
| `Fresh herbs` (Rau thơm) | 1 vạch | `$1` | `$0.5 – $1.5` |
| `Tomato` (Cà chua) | 1 vạch | `$1` | `$0.5 – $1.5` |
| `Garlic` (Tỏi) | 1 vạch | `$1` | `$0.5 – $1.5` |
| `Rice` (Cơm/Gạo) | 2 vạch | `$2` | `$1.5 – $2.5` |
| `Rice noodles` (Bún) | 2 vạch | `$2` | `$1.5 – $2.5` |
| `Tofu` (Đậu hũ) | 2 vạch | `$2` | `$1.5 – $2.5` |
| `Chicken` (Thịt gà) | 3 vạch | `$3` | `$2.5 – $3.5` |
| `Shrimp` (Tôm) | 3 vạch | `$3` | `$2.5 – $3.5` |
| `Beef` (Thịt bò) | 4 vạch | `$4` | `$3.5 – $4.5` |

### 5.2. 7 Món ăn, Công thức & Giá tham chiếu (Pricing — Winer, 1986)
**Công thức bắt buộc:**
- `recipe_cost = sum(qty * typical_wholesale_price)`
- `reference_price = round(recipe_cost * menu_markup)` (dùng **1 hệ số `menu_markup` chung cho toàn bộ 7 món**, mặc định `1.6`, Host chỉnh được).
- Lưu ý chiến lược: món giá vốn cao tạo biên lợi nhuận tuyệt đối lớn hơn.

| # | Tên món ăn | Phân tầng giá (5 vạch) | Công thức nguyên liệu | Ghi chú khẩu vị/chay |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `Vegetarian Fried Rice` | everyday (2/5) | 1 Rice, 1 Tofu, 1 Tomato, 1 Fresh herbs, 1 Garlic | Vegan / Chay |
| 2 | `Tofu & Tomato Soup` | everyday (2/5) | 1 Tofu, 2 Tomato, 1 Fresh herbs, 1 Garlic | Vegan / Chay |
| 3 | `Shrimp Spring Rolls` | everyday (2/5) | 1 Shrimp, 1 Rice paper, 1 Rice noodles, 1 Fresh herbs | Hải sản |
| 4 | `Grilled Chicken Noodles` | everyday (2/5) | 1 Chicken, 1 Rice noodles, 1 Fresh herbs, 1 Garlic | Thịt gà |
| 5 | `Crispy Chicken Rice` | everyday (2/5) | 1 Chicken, 1 Rice, 1 Tomato, 1 Garlic | Thịt gà, đồ chiên |
| 6 | `Huế Spicy Beef Noodles` | **premium** (4/5) | **1 Rice noodles, 1 Beef, 1 Shrimp, 1 Fresh herbs, 1 Garlic** *(chính xác theo tài liệu)* | Bò + Tôm, cay |
| 7 | `Shaking Beef` | **top** (5/5) | **2 Beef**, 1 Rice, 1 Tomato, 1 Fresh herbs, 1 Garlic *(2 Beef chính xác theo tài liệu)* | Thịt bò cao cấp |

### 5.3. 8 Sự kiện Cung – Cầu (Supply & Demand Shocks)
Quy ước độ mạnh mặc định (Host chỉnh được): `mild` (1 vạch = ±15%), `clear` (2 vạch = ±30%), `strong` (3 vạch = ±50% — ví dụ Beef từ `$4` tăng lên `$6` đúng như ví dụ trong cẩm nang).

| # | Sự kiện | Phía Cung (Giá sỉ nguyên liệu) | Phía Cầu (Hệ số `event` vào WTP) |
| :-: | :--- | :--- | :--- |
| 1 | **Mekong Delta Floods** | ↗ `Fresh herbs, Tomato` (clear, +30%) | Không đổi (`1.0`) |
| 2 | **Foot-and-Mouth Outbreak** | ↗ `Beef` (strong, +50%) | ↘ `Huế Spicy Beef Noodles, Shaking Beef` (clear, -30%) |
| 3 | **HCMC Food Festival** | Không đổi | ↗ `All dishes` (clear, +30%) |
| 4 | **Cheap Imported Seafood** | ↘ `Shrimp` (clear, -30%) | Không đổi (`1.0`) |
| 5 | **Truck Drivers' Strike** | ↗ `Rice noodles, Rice` (strong, +50%) | Không đổi (`1.0`) |
| 6 | **Bumper Harvest** | ↘ `Fresh herbs, Garlic` (clear, -30%) | Không đổi (`1.0`) |
| 7 | **Viral Huế Noodles Trend** | Không đổi | ↗ `Huế Spicy Beef Noodles` (clear, +30%) |
| 8 | **Sudden Inflation** | ↗ `Beef, Chicken, Shrimp` (strong, +50%) | ↘ `All dishes` (clear, -30%) |

### 5.4. 10 Thực khách (Personas), Công thức WTP & Ma trận ẩn (Host-Only)
**Công thức bắt buộc:**
- Thang `affinity` (8 bậc): `refuses (0.0)`, `dislikes (0.65)`, `so-so (0.8)`, `okay (0.9)`, `neutral (1.0)`, `likes (1.15)`, `loves (1.3)`, `favourite (1.5)`.
- `spend` (hệ số chi tiêu theo thu nhập & hoàn cảnh): `tight (0.8)`, `modest (0.95)`, `average (1.05)`, `comfortable (1.2)`, `generous (1.4)`.
- `base_WTP = affinity === 0 ? 0 : round(reference_price * affinity * spend)`
- `budget` = giá trị `base_WTP` cao nhất trong cả 7 món của thực khách đó (hoặc theo vòng).
- `effective_WTP = round(base_WTP * event_multiplier * plating_multiplier)`

**4 Manh mối hiển thị cho sinh viên trên thẻ Diner:** (1) Tastes/Khẩu vị, (2) Income/Mức chi tiêu, (3) Medical/Dietary Note, (4) Tiểu sử 3 phần (*3-part backstory*). **Tuyệt đối ẩn số WTP chính xác và ma trận phản ứng khỏi sinh viên!**

**Danh sách 10 thực khách & Ma trận giá trị / từ chối (`X` = refuses, hoàn toàn không mua ở bất kỳ giá nào):**
1. **Teacher Ngọc**: Gốc Huế, thích món truyền thống, ăn cân bằng; *Prediabetic* (hạn chế cơm trắng & đồ chiên); spend: `average`. *Favourite*: `Huế Spicy Beef Noodles`; *Likes*: `Shaking Beef`; *So-so/Okay*: các món còn lại (thấp hơn ở cơm chiên & gà chiên).
2. **Driver Minh**: Tài xế công nghệ đói bụng, vội vàng, cần no chắc bụng; spend: `modest`. *Loves/Favourite*: `Shaking Beef`, `Huế Spicy Beef Noodles`; *Okay/Likes*: gà, bún, cơm.
3. **Student Linh**: Ăn thuần chay (*Vegan for animal welfare*), ngân sách eo hẹp (`tight`). **Refuses (`X`)** cả 5 món có thịt/tôm (`Shrimp Spring Rolls`, `Grilled Chicken Noodles`, `Crispy Chicken Rice`, `Huế Spicy Beef Noodles`, `Shaking Beef`). Chỉ mua `Vegetarian Fried Rice` & `Tofu & Tomato Soup`.
4. **Devotee Hằng**: Người tu tập ăn chay trường, yêu sự thanh tịnh tinh tế; spend: `comfortable`. **Refuses (`X`)** cả 5 món thịt/tôm. Đánh giá cao (`likes/loves`) `Vegetarian Fried Rice` & `Tofu & Tomato Soup`.
5. **Trainer Bảo**: Huấn luyện viên thể hình, ưu tiên đạm cao (bò, gà); spend: `comfortable`. *Favourite*: `Shaking Beef`; *Loves*: `Huế Spicy Beef Noodles`; *Likes*: gà, gỏi cuốn.
6. **The Tú Family**: Gia đình có con nhỏ, ăn cân bằng, coi trọng sạch sẽ đáng tin; spend: `comfortable`. *Favourite*: `Shaking Beef`; chấp nhận đều cả 7 món.
7. **Tourist Jake**: Du khách quốc tế mê ẩm thực đường phố, sẵn sàng chi tiêu (`generous`). *Favourite*: `Huế Spicy Beef Noodles`, `Shaking Beef`; *Likes*: `Shrimp Spring Rolls`, `Grilled Chicken Noodles`.
8. **Office Worker Quang**: Nhân viên văn phòng bận rộn, chuộng bữa trưa nhanh gọn thực tế; spend: `average`. *Likes/Loves*: `Huế Spicy Beef Noodles`, `Shaking Beef`, `Crispy Chicken Rice`.
9. **Little Minh**: Em bé kén ăn, không ăn cay/đồ khó nhai; spend: `tight/modest`. **Refuses (`X`)** 3 món: `Tofu & Tomato Soup`, `Huế Spicy Beef Noodles`, `Shaking Beef`. Chỉ ăn `Vegetarian Fried Rice`, `Shrimp Spring Rolls`, `Grilled Chicken Noodles`, `Crispy Chicken Rice`.
10. **Uncle Tâm**: Việt kiều xa quê 20 năm mới về, bị gút nhẹ nhưng *"willing to risk it"* cho hương vị Sài Gòn/truyền thống xưa; spend: `generous`. *Favourite* (WTP rất cao): `Huế Spicy Beef Noodles`, `Shaking Beef`; *Likes/Okay*: các món còn lại.

**Quyết định mua hàng (How the Diner Decides):**
- `X (Not for me)`: Nếu `affinity == 0` → Từ chối mua (doanh thu = 0).
- `! (Too expensive)`: Nếu `asking_price > effective_WTP` (hoặc vượt `budget`) → Khách bỏ đi (doanh thu = 0).
- `✓ (Buys)`: Khách trả `min(asking_price, effective_WTP)` trong giới hạn `budget`.
- `Ranking (Độ hài lòng)`: Tỷ lệ thuận với thặng dư tiêu dùng (`effective_WTP - asking_price`) + thưởng lớn nếu đúng món `favourite` − trừ điểm mạnh nếu định giá quá cao (overpricing).

### 5.5. Khoa học cảm quan & 3 Kiểu bày trí (Plating — Michel et al., 2014; Lawless & Heymann, 2010)
Hiển thị mô tả ngắn + hình minh họa cho 3 kiểu:
- **Rustic:** Đĩa nhựa/hộp giấy, gọn gàng không trang trí cầu kỳ — cảm giác nhanh, gần gũi, bình dân.
- **Harmonious:** Sứ trắng, phối màu rau xanh nổi trên nền đỏ cà chua — cảm giác sạch sẽ, hài hòa, đáng tin cậy.
- **Refined:** Đĩa lớn nhiều khoảng trống, xếp cao nghệ thuật, chấm sốt, tỉa rau tinh tế — cảm giác cao cấp nhưng người đang đói có thể thấy *"quá ít"*.

**Ma trận phản ứng 10×3 CHÍNH XÁC 100% theo tài liệu** (quy đổi hệ số gợi ý: `▼▼` = `0.80`, `▼` = `0.90`, `–` = `1.00`, `▲` = `1.10`, `▲▲` = `1.25`; Host chỉnh được):
| Thực khách | Rustic | Harmonious | Refined |
| :--- | :---: | :---: | :---: |
| **Teacher Ngọc** | `–` | `▲▲` *(best)* | `▲` |
| **Driver Minh** | `▲▲` *(best)* | `–` | `▼▼` |
| **Student Linh** | `–` | `▲▲` *(best)* | `▼` |
| **Devotee Hằng** | `▼▼` | `▲` | `▲▲` *(best)* |
| **Trainer Bảo** | `▲` | `▲▲` *(best)* | `▼` |
| **The Tú Family** | `▼` | `▲▲` *(best)* | `–` |
| **Tourist Jake** | `▲` | `–` | `▲▲` *(best)* |
| **Office Worker Quang** | `▲▲` *(best)* | `–` | `▼` |
| **Little Minh** | `▼` | `▲▲` *(best)* | `▼▼` |
| **Uncle Tâm** | `▲▲` *(best)* | `–` | `▼` |

### 5.6. Hiệu ứng đóng khung & Khuyến mãi B2B (Framing — Tversky & Kahneman, 1981; Thaler, 1985)
Khi Seller đăng bán trên chợ B2B, có thể gắn khuyến mãi bằng **One-Tap Presets** và chọn **1 trong 2 cách diễn đạt tương đương toán học** (hoặc kiểu tặng kèm):
- **4 One-Tap Presets:**
  1. `Buy 2 get 1` (Giá thực trả = **67%** giá niêm yết)
  2. `Buy 3 get 1` (Giá thực trả = **75%**)
  3. `Buy 3 get 2` (Giá thực trả = **60%**)
  4. `Buy 5 get 2` (Giá thực trả = **71%**)
- **2 Khung ngôn từ tương đương (A/B Framing):**
  - Frame A ("Free"): `"Buy {X}, get {Y} free"` (VD: *"Buy 2, get 1 free"*)
  - Frame B ("Combo"): `"Combo: {X+Y} for the price of {X}"` (VD: *"Combo: 3 for the price of 2"*)
- **Tùy chọn thứ 3 (`Free gift`):** Tặng kèm nguyên liệu khác (VD: *"Buy 2 rice noodles, get 1 garlic free"*).
- **Ràng buộc kiểm tra (Validation Rules):**
  - `effective_price = unit_price * buy / (buy + get)`
  - Bắt buộc `effective_price >= floor_price` (giá sàn của nguyên liệu)
  - Bắt buộc `seller_stock >= paid_units + free_units` (đủ tồn kho giao hàng)
- **Theo dõi dữ liệu:** Server ghi lại số lượt xem/chọn mua giữa Frame A ("Free"), Frame B ("Combo") và Free Gift để hiển thị biểu đồ so sánh trong phần Debrief.

### 5.7. Kế toán giá vốn tồn kho (Inventory Costing — IAS 2 / Circular 200)
- Mỗi đội có một **Team Lot Book** lưu chi tiết từng lô hàng đã mua: `{ lotId, ingredient, qtyRemaining, unitCost, roundPurchased, timestamp }`.
- Khi Restaurant nấu món (hoặc Seller bán hàng), hệ thống chạy hàm replay sổ lô theo đúng 1 phương pháp đã khóa từ vòng 1:
  - **FIFO** (First In, First Out — mặc định)
  - **LIFO** (Last In, First Out — vẫn hỗ trợ để giảng dạy sự khác biệt lợi nhuận khi giá tăng, kèm ghi chú IFRS IAS 2 (2003) và Thông tư 200/2014/TT-BTC của Việt Nam không cho phép LIFO)
  - **Weighted Average** (Bình quân gia quyền)
- **Tính năng đối chiếu What-If tự động ở Debrief:** Với bất kỳ món nào được nấu khi giá nguyên liệu biến động giữa các vòng, hệ thống tự động tính song song **COGS & Lợi nhuận theo cả 3 phương pháp (FIFO vs LIFO vs Weighted Average)** để Host chiếu cho cả lớp thấy vì sao *"Cùng 1 món, cùng giá bán, nhưng lợi nhuận báo cáo lại chênh lệch"* (tái hiện đúng ví dụ `Shaking Beef` dùng 2 lô bò $4 và $6 → FIFO $8, WA $10, LIFO $12).

---

## 6. MÀN HÌNH TỔNG KẾT KHOA HỌC (KOLB DEBRIEF) & KHẢO SÁT SAU GAME
1. **Host Debrief Screen (theo Chu trình Kolb, 1984):**
   - Chia rõ 4 thẻ tương ứng 4 bước: **1. Experience** (tóm tắt diễn biến vòng) → **2. Reflect** (bảng xếp hạng lợi nhuận, sổ cái từng đội, phản ứng thực khách) → **3. Conceptualise** (tự động hiển thị các thẻ **"Try it in class"** câu hỏi gợi mở + thẻ **"The Science"** kèm đồ thị cung – cầu dịch chuyển `S→S1 / D→D1`, biểu đồ Framing A/B, bảng What-If COGS đúng với sự kiện vừa xảy ra) → **4. Experiment** (nút chuyển sang vòng tiếp theo).
2. **Thư viện "The Science" & 15 Trích dẫn APA:**
   - Có ngăn kéo / trang **"Science & References"** tích hợp đầy đủ 15 trích dẫn học thuật chuẩn APA từ tài liệu gốc: *Breidert et al. (2006), Crookall (2010), IASB (2003), Kalyanaram & Winer (1995), Kolb (1984), Lawless & Heymann (2010), Mankiw (2021), Michel et al. (2014), Ministry of Finance of Vietnam (2014), Pruitt & Grudin (2003), Simon (1956), Thaler (1985), Tversky & Kahneman (1981), Vlachopoulos & Makri (2017), Winer (1986)*.
3. **Post-Game Survey & Research Export:**
   - Khi Host kết thúc trận đấu, màn hình điện thoại sinh viên tự động hiện **Khảo sát sau trò chơi ngắn** (thang Likert 1–5 về mức độ hiểu WTP, Cung–Cầu, Framing, COGS và trải nghiệm học tập + 1 ô nhận xét mở).
   - Host có nút **Export CSV / JSON** xuất toàn bộ lịch sử giao dịch, lựa chọn framing, báo cáo lãi lỗ và kết quả khảo sát.

---

## 7. KẾ HOẠCH TRIỂN KHAI & TIÊU CHÍ KIỂM THỬ (YÊU CẦU THỰC HIỆN TUẦN TỰ)
Hãy thực hiện theo đúng 4 bước sau và xác nhận không có lỗi TypeScript / Runtime:
1. **Bước 1 — Thiết kế & Data Schema (`shared/gameConfig.ts` & `shared/types.ts`):** Định nghĩa toàn bộ 10 nguyên liệu, 7 món ăn, 8 sự kiện, 10 thực khách (kèm đầy đủ 4 manh mối + ma trận affinity/spend + ma trận plating 10×3), 4 presets framing, 15 trích dẫn APA và các câu hỏi debrief.
2. **Bước 2 — Core Engine & Unit Tests (`server/engine/`):** Viết riêng các module thuần túy có unit test (Vitest/Jest) cho: (a) Tính Reference Price & Menu Tiers, (b) Tính WTP / Effective WTP / Diner Decision & Ranking, (c) Promo Validation & Effective Price, (d) Lot Book Engine kiểm chứng chuẩn ví dụ FIFO ($8) vs WA ($10) vs LIFO ($12), (e) Event Randomizer không lặp 2 vòng liền.
3. **Bước 3 — Real-time Server & Socket Events (`server/`):** Xây dựng Room Manager, State Machine 7 giai đoạn, Shared Wallet/Stock atomic transactions, B2B Haggle Engine và Bot Teams cho Demo Mode.
4. **Bước 4 — Giao diện Host, Seller, Restaurant & Kiểm thử End-to-End (`client/`):** Xây dựng UI sắc nét theo chủ đề chợ Việt Nam màu nước, đầy đủ bảng giá phấn, đồ thị cung – cầu SVG/Recharts, ma trận ẩn của Host, màn hình Debrief 4 bước Kolb và Post-game Survey. Cuối cùng chạy build, chạy toàn bộ unit test và khởi động server để xác nhận ứng dụng hoạt động trơn tru không lỗi.