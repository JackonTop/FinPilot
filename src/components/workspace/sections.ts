import {
  ArrowLeftRight,
  Calculator,
  LayoutDashboard,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

export const overview = {
  href: "/dashboard",
  label: "Tổng quan",
  icon: LayoutDashboard,
} as const;

export const sections = {
  transactions: {
    href: "/transactions",
    label: "Giao dịch",
    icon: ArrowLeftRight,
    description: "Ghi lại khoản thu và khoản chi.",
    status: "Quản lý sổ giao dịch.",
  },
  copilot: {
    href: "/copilot",
    label: "Trợ lý AI",
    icon: Sparkles,
    description: "Đặt câu hỏi về chi tiêu và nhận câu trả lời dựa trên dữ liệu tài chính của bạn.",
    status: "Trợ lý sẽ khả dụng khi có dữ liệu giao dịch và kết nối AI.",
  },
  simulator: {
    href: "/simulator",
    label: "Mô phỏng",
    icon: Calculator,
    description: "Ước tính số tiền còn lại nếu bạn thực hiện một khoản mua dự kiến.",
    status: "Công cụ mô phỏng khoản mua đang được chuẩn bị.",
  },
  forecast: {
    href: "/forecast",
    label: "Dự báo",
    icon: TrendingUp,
    description: "Xem dòng tiền dự kiến và các thời điểm số dư có thể xuống thấp.",
    status: "Dự báo sẽ khả dụng khi có dữ liệu giao dịch.",
  },
  goals: {
    href: "/goals",
    label: "Mục tiêu",
    icon: Target,
    description: "Đặt mục tiêu tiết kiệm và theo dõi tiến độ theo từng mục tiêu.",
    status: "Tính năng mục tiêu tiết kiệm đang được chuẩn bị.",
  },
} as const;

export type WorkspaceSection = (typeof sections)[keyof typeof sections];
