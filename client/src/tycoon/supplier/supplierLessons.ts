import type { SupplierDaySummary } from './types';

export interface SupplierLesson {
  title: string;
  concept: string;
  explanation: string;
  tomorrowStrategy: string;
}

export function generateSupplierLesson(summary: SupplierDaySummary): SupplierLesson {
  if (summary.pendingAR > 0 && summary.cashAfter < 30) {
    return {
      title: 'Dòng tiền vs Lợi nhuận (Cash Flow vs. Profit)',
      concept: 'Cash Flow & A/R',
      explanation: `Bạn có $${summary.pendingAR.toFixed(2)} công nợ phải thu (Net-2) từ khách hàng lớn, nhưng tiền mặt hiện tại chỉ còn $${summary.cashAfter.toFixed(2)}. Doanh nghiệp có lãi trên giấy vẫn có thể thiếu tiền mặt nếu khách trả chậm.`,
      tomorrowStrategy: 'Ưu tiên nhận thêm đơn trả tiền mặt (Cash) để duy trì dòng tiền nhập hàng.',
    };
  }

  if (summary.spoilageLoss > summary.cogs * 0.1 && summary.spoilageLoss > 0) {
    return {
      title: 'Vòng quay hàng tồn kho & Hao hụt (Inventory Turnover)',
      concept: 'Holding Cost',
      explanation: `Hàng tươi sống hư hỏng qua đêm gây thiệt hại $${summary.spoilageLoss.toFixed(2)} (>10% giá vốn). Tồn kho quá lâu làm tăng chi phí lưu giữ.`,
      tomorrowStrategy: 'Chỉ nhập vừa đủ lượng đơn hàng hoặc nâng cấp Tủ mát / Kho lạnh.',
    };
  }

  if (summary.missedOutOfStock > 0) {
    return {
      title: 'Tồn kho an toàn & Dự báo cầu (Safety Stock)',
      concept: 'Safety Stock',
      explanation: `Bạn đã bỏ lỡ ${summary.missedOutOfStock} đơn hàng B2B vì kho không đủ hàng giao, làm giảm điểm Uy tín (Reliability).`,
      tomorrowStrategy: 'Giữ lượng tồn kho an toàn cho các mặt hàng bán chạy như Chanh và Đường.',
    };
  }

  if (summary.counterRejectedCount >= 2) {
    return {
      title: 'Quyền lực mặc cả & Giá cân bằng (Bargaining Power)',
      concept: 'Market Clearing Price',
      explanation:
        'Việc mặc cả tăng giá quá cao khiến nhiều đối tác từ chối đơn hàng. Giá cân bằng là mức giá hai bên cùng có lợi.',
      tomorrowStrategy: 'Chỉ tăng giá mặc cả khi tỷ lệ chấp nhận trên 60% hoặc khi bạn có Uy tín cao.',
    };
  }

  return {
    title: 'Quản trị chuỗi cung ứng B2B hiệu quả',
    concept: 'Supply Chain Margin',
    explanation:
      'Bạn đang cân đối tốt giữa giá nhập sỉ từ nông trại, sức chứa kho và biên lợi nhuận bán buôn cho các nhà hàng.',
    tomorrowStrategy: 'Tích lũy Uy tín (Reliability) để mở khóa các đơn hàng lớn và hợp đồng dài hạn.',
  };
}
