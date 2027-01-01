import type { DaySummaryData } from './types';

export interface EconomicLesson {
  title: string;
  concept: string;
  explanation: string;
  nextDayTip: string;
}

export function generateEconomicLesson(summary: DaySummaryData): EconomicLesson {
  const totalLost =
    summary.lostReasons.outOfStock +
    summary.lostReasons.wrongTaste +
    summary.lostReasons.tooExpensive +
    summary.lostReasons.lineTooLong;

  const outOfStockPct = totalLost > 0 ? summary.lostReasons.outOfStock / totalLost : 0;

  if (summary.lostReasons.outOfStock > 0 && outOfStockPct > 0.2) {
    return {
      title: 'Chi phí cơ hội khi hết hàng (Stockout Cost)',
      concept: 'Opportunity Cost',
      explanation: `Bạn đã bỏ lỡ ${summary.lostReasons.outOfStock} khách tiềm năng vì hết nguyên liệu. Trong kinh doanh, hết hàng không chỉ là doanh thu $0 — mà còn là chi phí cơ hội bị mất và giảm uy tín quán.`,
      nextDayTip: 'Hãy mua dự phòng thêm các nguyên liệu bán chạy trước khi bấm Bắt đầu ngày.',
    };
  }

  const reasons = [
    { key: 'wrongTaste', count: summary.lostReasons.wrongTaste },
    { key: 'tooExpensive', count: summary.lostReasons.tooExpensive },
    { key: 'outOfStock', count: summary.lostReasons.outOfStock },
    { key: 'lineTooLong', count: summary.lostReasons.lineTooLong },
  ].sort((a, b) => b.count - a.count);

  const topReason = reasons[0];

  if (topReason.count > 0 && topReason.key === 'wrongTaste') {
    return {
      title: 'Phù hợp thị trường & Khẩu vị (Product-Market Fit)',
      concept: 'Product-Market Fit',
      explanation:
        'Tỷ lệ chuyển đổi giảm vì món ăn hoặc cách bày trí chưa khớp với thực khách và sự kiện hôm nay. Điều chỉnh sản phẩm theo điều kiện thị trường là chìa khóa của Product-Market Fit.',
      nextDayTip: 'Đọc kỹ 4 manh mối của Thực khách và Sự kiện thị trường để chọn món + bày trí phù hợp.',
    };
  }

  if (topReason.count > 0 && topReason.key === 'tooExpensive') {
    return {
      title: 'Độ co giãn của cầu theo giá (Price Elasticity)',
      concept: 'Price Elasticity',
      explanation:
        'Khách bỏ đi vì giá bán cao hơn mức sẵn sàng chi trả (WTP). Tăng giá giúp tăng biên lợi nhuận mỗi phần, nhưng nếu cầu co giãn mạnh, tổng doanh thu thực tế sẽ giảm.',
      nextDayTip: 'Thử hạ giá bán gần mức giá tham chiếu hoặc dùng bày trí phù hợp để tăng WTP của khách.',
    };
  }

  if (summary.spoilageCount > 0) {
    return {
      title: 'Hàng tồn kho hư hỏng & Quản trị hao hụt',
      concept: 'Perishable Inventory',
      explanation: `${summary.spoilageCount} đơn vị nguyên liệu tươi bị hỏng qua đêm đã ăn trực tiếp vào lợi nhuận mà không tạo ra doanh thu.`,
      nextDayTip: 'Áp dụng mua vừa đủ (Just-in-Time) hoặc đầu tư Tủ lạnh / Kho bảo quản trong mục Nâng cấp.',
    };
  }

  const capacityPct = summary.maxCapacity > 0 ? summary.soldCount / summary.maxCapacity : 0;
  if (capacityPct < 0.2 && (summary.rentCost > 0 || summary.marketingCost > 0)) {
    return {
      title: 'Đòn bẩy hoạt động & Định phí (Fixed Costs)',
      concept: 'Operating Leverage',
      explanation:
        'Chi phí cố định (thuê mặt bằng, marketing) vẫn phải trả dù ngày bán chậm. Giữ định phí thấp vào những ngày thời tiết/sự kiện bất lợi giúp bảo vệ dòng tiền.',
      nextDayTip: 'Chỉ chạy chiến dịch Marketing vào ngày có Sự kiện tăng cầu hoặc món hợp khẩu vị.',
    };
  }

  const conversion = summary.walkedBy > 0 ? summary.soldCount / summary.walkedBy : 0;
  if (summary.netProfit > 0 && conversion > 0.6) {
    return {
      title: 'Kinh tế đơn vị lành mạnh (Healthy Unit Economics)',
      concept: 'Unit Economics',
      explanation:
        'Tỷ lệ chuyển đổi cao và biên lợi nhuận dương! Bạn đang tối ưu tốt cả giá vốn (COGS) lẫn giá bán.',
      nextDayTip: 'Hãy tái đầu tư lợi nhuận vào Nâng cấp công suất hoặc Marketing để nhân rộng doanh thu.',
    };
  }

  return {
    title: 'Quản trị giá vốn & Biên lợi nhuận (COGS & Margin)',
    concept: 'COGS & Margin',
    explanation:
      'Mỗi phần ăn bán ra đều phải bù đắp giá vốn nguyên liệu (COGS) và chi phí cố định trước khi tạo ra lợi nhuận ròng.',
    nextDayTip: 'Theo dõi bảng giá sỉ mỗi ngày và tận dụng các ngày giảm giá nguyên liệu để tối ưu COGS.',
  };
}
