import Link from 'next/link';

export default function HomePage() {
  return (
    <main>
      <section className="hero-section">
        <h1 className="hero-title">Quản Lý Dinh Dưỡng Khoa Học</h1>
        <p className="hero-subtitle">
          Thiết kế chế độ ăn uống lành mạnh của bạn, theo dõi nhu cầu calo khuyến nghị và quản lý các
          bữa ăn dinh dưỡng thông minh.
        </p>
        <Link
          href="/profile"
          className="btn btn-primary"
          style={{ padding: '14px 28px', fontWeight: 600 }}
        >
          HOÀN THÀNH HỒ SƠ BẮT ĐẦU
        </Link>
      </section>

      <div className="container">
        <div className="dashboard-grid">
          <Link href="/catalog" className="dashboard-card">
            <span className="card-icon">📖</span>
            <h3 className="card-title">Catalog</h3>
            <p className="card-desc">
              Tra cứu cơ sở dữ liệu món ăn và nguyên liệu, xem biểu đồ dinh dưỡng trực quan. Tự tạo
              các món ăn và bữa ăn mang phong cách cá nhân.
            </p>
          </Link>

          <Link href="/menu" className="dashboard-card">
            <span className="card-icon">📅</span>
            <h3 className="card-title">Menu Planner</h3>
            <p className="card-desc">
              Lên kế hoạch thực đơn ngày và tuần chi tiết. Đối chiếu tổng lượng calorie, đạm, béo,
              carb thực tế so với mục tiêu thể trạng của bạn.
            </p>
          </Link>

          <Link href="/profile" className="dashboard-card">
            <span className="card-icon">👤</span>
            <h3 className="card-title">Profile</h3>
            <p className="card-desc">
              Cập nhật chiều cao, cân nặng để tự động đo chỉ số BMI. Đặt mục tiêu tăng, giảm hoặc
              duy trì cân nặng để điều chỉnh nhu cầu năng lượng.
            </p>
          </Link>
        </div>
      </div>
    </main>
  );
}
