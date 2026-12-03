import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ChartNoAxesCombined, FlaskConical, LockKeyhole, Menu, ReceiptText, ShieldCheck, Sparkles, Target, TrendingUp } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { primaryAction, secondaryAction } from "@/components/workspace/styles";
import { getFinancialSummary, getMonthlyCashFlow } from "@/lib/finance/calculations";
import { makeDemoLedger } from "@/lib/finance/demo";
import { calculateSavingsPlan, savingsPlanningContext, shiftMonth } from "@/lib/finance/predictive";
import { categoryLabels, formatDate, formatVnd, vietnamToday } from "@/lib/finance/transactions";
import { ForecastPreview, PurchasePreview } from "./landing-interactive";
import "./landing.css";

const demo = "/dashboard?mode=demo";
const signup = "/login?intent=signup";
const productLinks = [{ href: "#copilot", label: "Trợ lý AI" }, { href: "#san-pham", label: "Sản phẩm" }, { href: "#du-bao", label: "Dự báo" }, { href: "#quyen-rieng-tu", label: "Quyền riêng tư" }];

function ProductNav() {
  return <header className="marketing-nav">
    <div className="marketing-wrap">
      <Brand/>
      <nav aria-label="Khám phá FinPilot" className="marketing-nav-links">{productLinks.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
      <div className="marketing-nav-actions"><Link href="/login">Đăng nhập</Link><Link href={signup} className={secondaryAction}>Tạo tài khoản</Link></div>
      <details className="marketing-mobile-menu">
        <summary aria-label="Mở menu"><Menu aria-hidden="true" size={22}/></summary>
        <nav aria-label="Khám phá FinPilot trên điện thoại">
          {productLinks.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}
          <Link href="/login">Đăng nhập</Link><Link href={signup}>Tạo tài khoản</Link><a href="/personal">Mở sổ cá nhân</a>
        </nav>
      </details>
    </div>
  </header>;
}

function LedgerPreview({ entries, today }: { entries: ReturnType<typeof makeDemoLedger>; today: string }) {
  const summary = getFinancialSummary(entries, { from: today.slice(0, 7) + "-01", through: today });
  const monthly = getMonthlyCashFlow(entries, today);
  const max = Math.max(1, ...monthly.flatMap(month => [month.incomeVnd, month.expensesVnd]));
  return <div className="marketing-console marketing-hero-console">
    <div className="marketing-console-bar"><strong><ChartNoAxesCombined aria-hidden="true" size={18}/> Tổng quan tài chính</strong><span>Dữ liệu mẫu</span></div>
    <div className="marketing-balance"><span>Số dư ghi nhận</span><strong>{formatVnd(summary.currentBalanceVnd)}</strong></div>
    <div className="marketing-bars">
      <p>Thu nhập và chi tiêu · 6 tháng</p>
      <div className="marketing-bar-grid">
        {monthly.map(month => <div key={month.month} className="marketing-bar-month">
          <div className="marketing-bar-track" title={month.month + " · Thu " + formatVnd(month.incomeVnd) + " · Chi " + formatVnd(month.expensesVnd)}>
            <i aria-hidden="true" style={{height: (month.incomeVnd / max * 100) + "%"}}/><i aria-hidden="true" style={{height: (month.expensesVnd / max * 100) + "%"}}/>
            <span className="sr-only">{month.month}, thu {formatVnd(month.incomeVnd)}, chi {formatVnd(month.expensesVnd)}</span>
          </div>
          <span>{month.month.slice(5)}</span>
        </div>)}
      </div>
      <div className="marketing-legend"><span>Thu nhập</span><span>Chi tiêu</span></div>
    </div>
  </div>;
}

const questions = [
  ["Tôi có cần tài khoản để dùng FinPilot?", "Bạn có thể mở bản mẫu ngay. Tài khoản dành cho sổ cá nhân và mục tiêu bạn muốn lưu trên hệ thống."],
  ["Bản mẫu có xuất hiện trong sổ cá nhân không?", "Giao dịch và mục tiêu mẫu được lưu riêng trong trình duyệt. Khi bạn đăng nhập, sổ cá nhân hiển thị dữ liệu của tài khoản đó."],
  ["FinPilot có kết nối ngân hàng hay chuyển tiền không?", "Hiện bạn ghi giao dịch vào sổ. Mô phỏng khoản mua chỉ tính tác động lên dự báo và không thực hiện giao dịch."],
  ["Dự báo được tính như thế nào?", "FinPilot dùng số dư đã ghi nhận, lịch sử chi tiêu và các khoản định kỳ nhận diện được. Dự báo là ước tính và có thể thay đổi khi bạn cập nhật sổ."],
  ["Copilot nhận những dữ liệu nào?", "Trong bản mẫu, Cloudflare Workers AI nhận câu hỏi do FinPilot định sẵn. Khi dùng Copilot trong sổ tài khoản, Cloudflare chỉ nhận yêu cầu chọn công cụ. Câu hỏi bạn gõ và dữ liệu sổ được xử lý trên máy chủ FinPilot."],
];

export function LandingPage() {
  const today = vietnamToday();
  const entries = makeDemoLedger(today);
  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const goal = { name: "Quỹ học tập", targetVnd: 10_000_000, savedVnd: 0, targetDate: shiftMonth(today, 3) };
  const {capacityVnd,forecast}=savingsPlanningContext(entries,today);
  const plan = calculateSavingsPlan(goal,today,capacityVnd,forecast);
  return <div className="marketing">
    <ProductNav/>
    <main id="marketing-main">
      <section className="marketing-hero">
        <div className="marketing-wrap marketing-split marketing-hero-grid">
          <div className="marketing-enter">
            <p className="marketing-kicker"><Sparkles aria-hidden="true" size={15}/> Your Financial Copilot</p>
            <h1>Hiểu <span className="whitespace-nowrap">dòng tiền</span> hôm nay. <em>Làm chủ <span className="whitespace-nowrap">tài chính</span> ngày mai.</em></h1>
            <p className="marketing-intro">Nhìn rõ tiền đi đâu, hỏi trợ lý bằng tiếng Việt và thử các quyết định tài chính trên cùng một sổ thu chi.</p>
            <div className="marketing-actions"><Link href={demo} className={primaryAction}>Trải nghiệm ngay <ArrowUpRight aria-hidden="true" size={17}/></Link><Link href={signup} className={secondaryAction}>Tạo tài khoản</Link></div>
            <a className="marketing-text-link" href="/personal">Mở sổ cá nhân <ArrowRight aria-hidden="true" size={16}/></a>
          </div>
          <LedgerPreview entries={entries} today={today}/>
        </div>
        <a href="#vi-sao" className="marketing-index"><ArrowDown aria-hidden="true" size={16}/> Khám phá FinPilot</a>
      </section>

      <section id="vi-sao" className="marketing-wrap marketing-band marketing-problem">
        <div><p className="marketing-kicker">Từ ghi chép đến quyết định</p><h2>Biết mình còn bao nhiêu chỉ là bước đầu.</h2></div>
        <div className="marketing-problem-lines">
          <p><ReceiptText aria-hidden="true"/>Chi tiêu tháng này tăng vì tiền nhà hay vì những khoản nhỏ?</p>
          <p><TrendingUp aria-hidden="true"/>Sau ngày đóng tiền phòng, số dư có đủ đến kỳ lương?</p>
          <p><Target aria-hidden="true"/>Mua laptop tuần này có làm chậm mục tiêu tiết kiệm?</p>
        </div>
      </section>

      <section id="copilot" className="marketing-feature-band">
        <div className="marketing-wrap marketing-split marketing-band">
          <div><p className="marketing-kicker"><Sparkles aria-hidden="true" size={17}/> FinPilot Copilot</p><h2>Từ một câu hỏi đến những con số có căn cứ.</h2>
            <p className="marketing-intro">Copilot dùng công cụ tài chính của FinPilot để giải thích số liệu giả lập bằng tiếng Việt. Bạn có thể tự thử công cụ mô phỏng khoản mua.</p>
            <Link href="/simulator?mode=demo" className={primaryAction}>Thử mô phỏng khoản mua <ArrowUpRight aria-hidden="true" size={17}/></Link>
          </div>
          <div className="marketing-console marketing-chat">
            <div className="marketing-console-bar"><strong><Sparkles aria-hidden="true" size={17}/> Trợ lý tài chính AI</strong><span>Minh họa · Dữ liệu mẫu</span></div>
            <div className="marketing-chat-content">
              <p className="marketing-question">Mình muốn để dành 10.000.000 ₫ trong ba tháng. Mỗi tháng cần dành bao nhiêu?</p>
              <div className="marketing-evidence"><h3>Kế hoạch tiết kiệm</h3><dl>
                <div><dt>Mục tiêu giả định</dt><dd>{formatVnd(goal.targetVnd)}</dd></div>
                <div><dt>Cần để dành mỗi tháng</dt><dd>{formatVnd(plan.requiredMonthlyVnd)}</dd></div>
              </dl><p>Số liệu do bộ tính của FinPilot tạo từ mục tiêu mẫu.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="san-pham" className="marketing-wrap marketing-band">
        <p className="marketing-kicker">Một sổ tài chính</p><h2>Từ từng khoản chi đến kế hoạch dài hạn.</h2>
        <div className="marketing-bento">
          <Link href="/transactions?mode=demo" className="marketing-tile marketing-tile-ledger">
            <span><ReceiptText aria-hidden="true" size={21}/> Giao dịch <ArrowUpRight aria-hidden="true" size={16}/></span>
            <h3>Biết tiền đã đi đâu.</h3>
            <div className="marketing-mini-ledger">{recent.map(entry => <div key={entry.id}><p>{entry.description}<small>{categoryLabels[entry.category]} · {formatDate(entry.date)}</small></p><strong>{entry.direction === "expense" ? "−" : "+"}{formatVnd(entry.amountVnd)}</strong></div>)}</div>
            <small>Dữ liệu mẫu</small>
          </Link>
          <Link href="/goals?mode=demo" className="marketing-tile marketing-tile-goals">
            <span><Target aria-hidden="true" size={21}/> Mục tiêu <ArrowUpRight aria-hidden="true" size={16}/></span><h3>Biến mục tiêu thành khoản để dành mỗi tháng.</h3><p>Đặt số tiền và hạn mong muốn, rồi theo dõi tiến độ.</p>
          </Link>
          <a href="#du-bao" className="marketing-tile marketing-tile-forecast">
            <span><TrendingUp aria-hidden="true" size={21}/> Dự báo dòng tiền <ArrowUpRight aria-hidden="true" size={16}/></span><h3>Thấy trước ngày số dư xuống thấp.</h3>
          </a>
          <a href="#mo-phong" className="marketing-tile">
            <span><ChartNoAxesCombined aria-hidden="true" size={21}/> Mô phỏng <ArrowUpRight aria-hidden="true" size={16}/></span><h3>Thử dời ngày mua và xem điều gì thay đổi.</h3>
          </a>
        </div>
      </section>

      <section id="du-bao" className="marketing-feature-band">
        <div className="marketing-wrap marketing-split marketing-band marketing-chart-split">
          <ForecastPreview entries={entries} today={today}/>
          <div><p className="marketing-kicker">Nhìn trước dòng tiền</p><h2>Tháng tới, ngày nào dễ thiếu tiền?</h2>
            <p className="marketing-intro">Đổi kỳ dự báo để xem số dư dự kiến và ngày xuống thấp nhất. Ước tính dựa trên lịch sử thu chi và các khoản định kỳ.</p>
            <Link href="/forecast?mode=demo" className="marketing-text-link">Mở dự báo đầy đủ <ArrowRight aria-hidden="true" size={16}/></Link>
          </div>
        </div>
      </section>

      <section id="mo-phong" className="marketing-wrap marketing-split marketing-band marketing-purchase">
        <div><p className="marketing-kicker">Thử trước khi chi</p><h2>Mua laptop ngày mai hay chờ thêm hai tuần?</h2>
          <p className="marketing-intro">Thử hai ngày mua khác nhau với cùng mức giá. Biểu đồ so sánh dòng tiền sau khoản mua với dự báo cơ sở trong 30 ngày.</p>
          <Link href="/simulator?mode=demo" className="marketing-text-link">Mô phỏng khoản mua của bạn <ArrowRight aria-hidden="true" size={16}/></Link>
        </div>
        <PurchasePreview entries={entries} today={today}/>
      </section>

      <section className="marketing-wrap marketing-band marketing-how">
        <p className="marketing-kicker">Cách FinPilot hoạt động</p><h2>Bắt đầu từ một sổ thu chi.</h2>
        <ol>
          <li><ReceiptText aria-hidden="true"/><h3>Ghi lại thu nhập và khoản chi</h3><p>Thêm giao dịch, chọn danh mục và xem tổng quan theo kỳ.</p></li>
          <li><Sparkles aria-hidden="true"/><h3>Xem cách Copilot dùng dữ liệu mẫu</h3><p>Trợ lý dùng số liệu giả lập để giải thích tác động của một khoản mua.</p></li>
          <li><TrendingUp aria-hidden="true"/><h3>Thử một quyết định</h3><p>Đổi ngày mua, xem kỳ dự báo hoặc lập kế hoạch tiết kiệm.</p></li>
        </ol>
      </section>

      <section id="quyen-rieng-tu" className="marketing-feature-band">
        <div className="marketing-wrap marketing-band marketing-privacy">
          <div><p className="marketing-kicker"><ShieldCheck aria-hidden="true" size={17}/> Quyền riêng tư</p><h2>Bản mẫu và sổ cá nhân là hai không gian riêng.</h2></div>
          <dl>
            <div><dt><FlaskConical aria-hidden="true"/> Bản mẫu</dt><dd>Bạn có thể thử ngay. Thay đổi trong sổ mẫu lưu trên trình duyệt và không được nhập vào tài khoản.</dd></div>
            <div><dt><LockKeyhole aria-hidden="true"/> Sổ cá nhân</dt><dd>Sổ chỉ mở với phiên đăng nhập hợp lệ. Copilot chỉ đọc sổ và tính số liệu trong FinPilot. Tài khoản đánh giá có sổ riêng chứa dữ liệu giả lập.</dd></div>
          </dl>
        </div>
      </section>

      <section id="cau-hoi" className="marketing-wrap marketing-band marketing-faq">
        <div><p className="marketing-kicker">Trước khi bắt đầu</p><h2>Câu hỏi thường gặp</h2></div>
        <div>{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>

      <section className="marketing-cta">
        <div className="marketing-wrap marketing-band">
          <p className="marketing-kicker">Your Financial Copilot</p><h2>Bạn muốn hiểu gì về tiền của mình?</h2>
          <div className="marketing-actions"><Link href={demo} className={primaryAction}>Trải nghiệm ngay <ArrowUpRight aria-hidden="true" size={17}/></Link><Link href={signup} className={secondaryAction}>Tạo tài khoản</Link><Link href="/login" className="marketing-text-link">Đăng nhập</Link></div>
        </div>
      </section>
    </main>
    <footer className="marketing-wrap marketing-footer">
      <div><Brand/><p>Your Financial Copilot</p></div>
      <nav aria-label="Liên kết cuối trang"><a href="#san-pham">Sản phẩm</a><a href="#quyen-rieng-tu">Quyền riêng tư</a><Link href="/login">Đăng nhập</Link><Link href={signup}>Tạo tài khoản</Link></nav>
      <span>FinPilot · MoMo TechDay 2026</span>
    </footer>
  </div>;
}
