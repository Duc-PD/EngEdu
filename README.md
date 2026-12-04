# EngEdu

Ứng dụng học tiếng Anh bằng tiếng Việt, viết bằng React Native, Expo SDK 58 và TypeScript. Giao diện hỗ trợ điện thoại, máy tính bảng và trình duyệt.

## Chạy ứng dụng

1. Cài các gói bằng `npm ci` nếu đây là bản sao mới của dự án.
2. Trong Google Auth Platform của EngEdu, tạo OAuth client loại **Web application**. Đăng ký chính xác URI chuyển hướng `http://127.0.0.1:8082/engedu-api/v1/auth/callback`. Tải JSON của client vào `.engedu-auth/google-client.json`, hoặc đặt `GOOGLE_OAUTH_CLIENT_ID` và `GOOGLE_OAUTH_CLIENT_SECRET` trong môi trường máy chủ. Chọn đối tượng sử dụng phù hợp và thêm tài khoản thử nghiệm khi ứng dụng OAuth còn ở chế độ Testing. [Google OAuth cho máy chủ web](https://developers.google.com/identity/protocols/oauth2/web-server)
3. Chạy `npx expo start --localhost --port 8082`, sau đó mở `http://127.0.0.1:8082`. Để dùng trên điện thoại hoặc tên miền riêng, đặt `ENGEDU_PUBLIC_ORIGIN` thành địa chỉ HTTPS của máy chủ mà cả điện thoại và trình duyệt truy cập được, rồi đăng ký URI chuyển hướng cùng tên miền. Ứng dụng điện thoại mở Google bằng trình duyệt hệ thống và nhận mã xác nhận dùng một lần. Bản cài độc lập sử dụng `EXPO_PUBLIC_ENGEDU_AI_URL` trỏ tới `/engedu-api/v1` trên máy chủ này.
4. Bật Cloud Resource Manager API trong dự án chứa OAuth client để EngEdu có thể liệt kê dự án và tra Project ID. Học viên đăng nhập Google, cấp quyền và chọn dự án của mình hoặc nhập Project ID hay Project number. Nếu có đúng một dự án, EngEdu chọn sẵn và chờ học viên bấm **Kết nối dự án và tạo khóa**.
5. Dự án học viên cần bật Service Usage API. EngEdu dùng dịch vụ này để bật API Keys API và Generative Language API khi cần, rồi tạo hoặc dùng lại khóa giới hạn cho Gemini. Học viên cần quyền quản lý khóa và bật dịch vụ. Google có thể yêu cầu xác minh dự án để dùng gói miễn phí. [Quyền quản lý API Keys](https://docs.cloud.google.com/api-keys/docs/create-manage-api-keys) · [Dự án Gemini](https://ai.google.dev/gemini-api/docs/api-key)

Máy chủ lưu số dự án cho từng tài khoản trong `.engedu-auth/projects`. Khóa Gemini được giữ trong bộ nhớ máy chủ trong phiên học. Khi đăng xuất hoặc máy chủ khởi động lại, học viên đăng nhập lại để lấy đúng khóa trong dự án đã chọn. Dữ liệu bài làm mới được phân theo tài khoản trên thiết bị. Khi triển khai cho người dùng bên ngoài, cấu hình màn hình xin quyền và hoàn tất các bước xác minh OAuth mà Google yêu cầu cho phạm vi `cloud-platform`. [Xác minh ứng dụng OAuth](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)

Sau khi đăng nhập, học viên có thể chọn **Vào học trước** để làm bài có sẵn. Khi cần dùng AI, mở **Cài đặt âm thanh → Kết nối Gemini**. Các bài lưu trước khi ứng dụng có tài khoản vẫn ở bộ nhớ cũ trên thiết bị và chưa được gán cho học viên nào.

Metro phục vụ API ở `/engedu-api/v1` và tài liệu ở `/engedu-material/`. Web dùng cùng địa chỉ với ứng dụng. Khi thử trên điện thoại cùng mạng, đặt `ENGEDU_DEVICE_IP` bằng IP của điện thoại và chạy Expo ở chế độ LAN, đồng thời dùng máy chủ HTTPS cho luồng đăng nhập Google. Bản xuất tĩnh cần một máy chủ phục vụ cả hai đường dẫn. Khi triển khai, lưu thư mục `ENGEDU_AUTH_DIR` trên ổ đĩa riêng của máy chủ, bên ngoài thư mục phục vụ tệp công khai.

## Các chế độ học

| Tab | Nội dung |
| --- | --- |
| Chat | Chạm micro để nói rồi chạm lần nữa để gửi. Echo nghe cả tiếng Anh và tiếng Việt, trả lời theo mạch trò chuyện và hỏi lại khi một chi tiết bị lẫn trong tiếng ồn. Có thể trả lời bằng giọng nói hoặc bàn phím. |
| Grammar | Tra từ Oxford theo CEFR, học 18 chủ điểm ngữ pháp và tạo bài ôn bằng AI. Cả 12 thì đều có câu khẳng định, phủ định, câu hỏi, dấu hiệu nhận biết và quy tắc chia động từ. |
| IELTS | Bốn kỹ năng, đề mẫu có sẵn và đề mới do AI soạn. Thi Listening 30 phút, Reading và Writing 60 phút, Speaking 12 phút. |
| TOEIC | Parts 1–7, luyện nói và viết trong tình huống công sở. Thi L&R rút gọn 45 phút hoặc đủ 200 câu trong 120 phút, Speaking 20 phút, Writing 60 phút. |

Trong Chat, mở **Cài đặt âm thanh → Giọng tiếng Anh → Anh–Anh** để nghe Echo nói bằng giọng Winchester. Theo cấu hình mặc định, ba lời chào theo chủ đề và các câu trả lời trực tiếp dùng cùng giọng hội thoại. Lời chào có sẵn trên thiết bị.

Tám bài nghe mẫu có âm thanh đóng gói sẵn. Với đề Listening do AI tạo, EngEdu tạo giọng đọc cho từng phần, kiểm tra dữ liệu âm thanh và lưu trên thiết bị. Bài chỉ mở sau khi tất cả các bản đọc đã sẵn sàng. Khi tạo audio bị gián đoạn, nút tiếp tục dùng lại những bản thu đã lưu. [Gemini speech generation](https://ai.google.dev/gemini-api/docs/speech-generation)

Reading hiển thị bài đọc và phiếu trả lời cạnh nhau trên màn hình rộng. Điện thoại có nút chuyển giữa hai phần. Listening có thanh phát, tua và điều chỉnh tốc độ khi luyện tập. Học viên có thể tô sáng, lưu ghi chú và chuyển đến câu theo số. Speaking hiện nhận xét khi hoàn tất ghi âm các câu của một bài luyện. Writing có nút **Hoàn thành và xem điểm**. Nhận xét AI trích câu trong bài làm, đề xuất cách sửa và giải thích bằng tiếng Việt.

## Thời gian và điểm thi

Trong **IELTS** hoặc **TOEIC**, chọn kỹ năng rồi mở **Đề đã công bố**. IELTS có phiếu đề và audio gốc, các dạng bài Reading và bản trích Test 1 của IELTS 19 Academic. Audio của cuốn Cambridge cần quyền truy cập Resource Bank. Kho TOEIC gồm video câu hỏi từng Part trong đợt công bố số 18 của YBM. Phiếu trả lời cá nhân được lưu riêng cho từng bài. [Tài liệu IELTS](https://m.ielts.co.kr/guide/ielts_test_sample.php) · [Cambridge IELTS 19](https://shop.cambridge.org/english/product/2700241558) · [Kho đề TOEIC của YBM](https://exam.toeic.co.kr/content/common/realQuestion.php?examCate=TOE)

Với **Speaking** và **Writing**, có thể mở phiếu gốc, ghi âm hoặc viết bài ngay trong ứng dụng. IELTS có Part 1–3 và Academic Writing Task 1–2. TOEIC có đề mẫu ETS và 8 video câu hỏi đã thi của YBM trong nửa cuối năm 2025. Khi làm bài từ video, nhập câu hỏi đã chọn cùng dữ kiện cần thiết để AI chấm đúng nội dung. Ứng dụng lưu bản chép lời, bài viết và câu hỏi theo từng tài liệu trên thiết bị. [Đề mẫu ETS](https://www.ets.org/pdfs/toeic/toeic-speaking-writing-sample-tests.pdf) · [Đề Speaking và Writing đã thi của YBM](https://exam.toeic.co.kr/content/common/realQuestion.php?examCate=TOS)

Trong **Bài luyện**, chọn kỹ năng và phần muốn học để xem danh sách đề của riêng phần đó. Nếu danh sách trống, chọn **Tạo bài mới với AI**. Mỗi đề luyện TOEIC Part 1 mới có 6 ảnh, mỗi ảnh đi kèm 4 mô tả trong audio. Mỗi đề luyện Part 2 mới có 10 câu. Người học nghe câu hỏi hoặc lời nói cùng 3 phương án rồi chọn A, B hoặc C trên phiếu trả lời.

Mỗi bài luyện hoặc đề thi thử mới do AI tạo có một mã riêng. Tìm theo mã hoặc tên bài trong danh sách đề luyện hoặc trong **Đề đã lưu** của chế độ kiểm tra. **Làm lại đề này** bắt đầu lượt mới với cùng nội dung và đáp án. Lịch sử điểm thi giữ riêng từng lượt. Đề mới được đối chiếu với kho đề trên thiết bị để phát hiện bài đọc, kịch bản nghe hoặc bộ câu hỏi trùng. Phần nói và viết lưu câu trả lời mẫu. Các đáp án và bài mẫu được mở sau khi người học hoàn thành bài. [Định dạng IELTS Academic](https://ielts.org/take-a-test/test-types/ielts-academic-test) · [Đề mẫu TOEIC của ETS](https://www.ets.org/toeic/test-takers/prepare.html)

Đồng hồ bắt đầu khi cả đề và audio đã sẵn sàng. Hạn chót và câu trả lời được lưu trên thiết bị. Khi ứng dụng bị đóng, lần mở sau đối chiếu thời gian thực, khóa bài hết hạn rồi tiếp tục chấm. Nếu kết nối lỗi, có thể chấm lại bài đã nộp. Lịch sử lưu bằng AsyncStorage. Bản ghi nói đang chờ chấm sử dụng tệp âm thanh trên thiết bị hoặc IndexedDB trên web.

IELTS Speaking dành 4 phút cho Part 1, 1 phút chuẩn bị và 2 phút nói cho Part 2, sau đó 5 phút cho Part 3. TOEIC L&R đầy đủ chia 45 phút nghe và 75 phút đọc. Mini-Test chia 17 phút nghe và 28 phút đọc. TOEIC Part 2 có ba lựa chọn A, B, C trong cả bài luyện lẫn bài kiểm tra. [Định dạng IELTS Speaking](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking) · [Định dạng TOEIC L&R](https://www.ets.org/toeic/about/listening-reading.html)

Điểm trong ứng dụng là ước lượng luyện tập. Listening và Reading đối chiếu đáp án, sau đó quy đổi theo kỹ năng. TOEIC L&R dùng phép xấp xỉ riêng cho từng phần 5–495 vì bảng quy đổi phụ thuộc đề. AI nhận xét Writing và Speaking theo tiêu chí tương ứng. Với IELTS Speaking, dữ liệu chuyển đến AI là bản chép lời nên mục phát âm được ghi là chưa đủ dữ liệu. [IELTS scoring](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) · [TOEIC scaled scores](https://www.ets.org/toeic/about/faq/product-specific-faq/toeic-listening-reading.html)

## Học liệu và nguồn

Danh mục Oxford có 5.975 mục theo từ và loại từ. Mỗi mục liên kết tới mục từ của Oxford để đọc ví dụ gốc. Phiên âm, nghĩa Việt và câu minh họa ngoại tuyến được ghép từ nguồn Anh–Việt mở và phần bổ sung của EngEdu. Các đề mẫu được biên soạn cho ứng dụng. [Oxford 3000 & 5000](https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000)

Dữ liệu từ điển Anh–Việt được trích chọn, ghép theo từ loại và bổ sung cho mục thiếu. Phần dữ liệu phái sinh được cung cấp dưới CC BY-SA 4.0. Các tác giả và nguồn gốc được ghi trong `src/data/DICTIONARY-ATTRIBUTION.md` và `src/data/DICTIONARY-LICENSE.txt`. Có thể tái tạo bằng `node scripts/build-lexicon.cjs <oxford-list.html> <dictionary_en_vi.db>` trên Node có hỗ trợ `node:sqlite`. [Nguồn dữ liệu Anh–Việt](https://github.com/skypediacode/english-vietnamese-dictionary)

Trong **Grammar → Cụm từ**, có thể tra ngoại tuyến 3.690 mục thuộc ba nhóm Phrasal Verbs, Collocations và Idioms bằng tiếng Anh hoặc nghĩa tiếng Việt có dấu hay không dấu. Có 159 cụm được biên soạn theo ba chủ đề đời sống, công việc và học thuật. Mỗi nghĩa có ví dụ riêng, có thể mở thêm nghĩa và nghe cách dùng của cụm trong câu.

Tệp `src/data/phrase-dictionary.json` được trích lọc từ từ điển Anh–Việt của Skypedia. Tạo lại tệp bằng `node scripts/build-phrase-dictionary.cjs <dictionary_en_vi.db>` với Node hỗ trợ `node:sqlite`. Bản dữ liệu nguồn có SHA-256 `0166ecc317694b8cc210b634689b42302a7a4b11188c8810df31f5b5a90cd791`. Bản trích dùng cùng giấy phép với nguồn. [Từ điển và tác giả](https://github.com/skypediacode/english-vietnamese-dictionary) · [Giấy phép CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Sáu ảnh bài tập lấy từ bộ dữ liệu scikit-image 0.25.2, gồm coffee (Rachel Michetti), camera, astronaut (NASA), rocket (SpaceX), stereo motorcycle (Middlebury Stereo Datasets) và Chelsea (Stefan van der Walt). [Thông tin tác giả và nguồn ảnh](https://scikit-image.org/docs/0.25.x/api/skimage.data.html)

## Kiểm tra

- `npm run typecheck` kiểm tra TypeScript.
- `npm run test:web` dựng một bản web riêng và chạy Playwright với micro giả lập cùng phản hồi API mô phỏng. Có thể chỉ định đường dẫn trình duyệt bằng `ENGEDU_BROWSER`. Trên máy chưa có trình duyệt tương thích, dùng `npx playwright install chromium`.
- `npx expo export --platform all` tạo các bundle Android, iOS và web.
