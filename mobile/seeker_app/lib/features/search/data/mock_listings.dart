import '../../../shared/models/listing.dart';

/// Temporary lookup until the detail API exists.
Listing? findMockListing(String id) {
  for (final l in kMockListings) {
    if (l.id == id) return l;
  }
  return null;
}

/// Placeholder data for building the UI before the API exists.
/// Real Baghdad district names, real property types (BUILD-DOC I.8, 4.5) —
/// never lorem ipsum. Replaced by the search API at build step 7.
const List<Listing> kMockListings = [
  Listing(
    id: 'L-1001',
    referenceCode: 'BGD-1001',
    titleAr: 'شقة حديثة بإطلالة على دجلة',
    descriptionAr:
        'شقة عصرية بموقع مميز في الكرادة الشرقية، تشطيب فاخر وإطلالة مفتوحة، قريبة من الخدمات والمولات ووسائل النقل.',
    propertyTypeAr: 'شقة',
    purpose: Purpose.sale,
    priceAmount: 750000000,
    priceCurrency: 'IQD',
    bedrooms: 3,
    bathrooms: 2,
    areaSize: 140,
    districtAr: 'الكرادة الشرقية',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة النخبة العقارية',
    isVerified: true,
    isFeatured: true,
    photoCount: 24,
    postedDaysAgo: 3,
    imageUrl:
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
  Listing(
    id: 'L-1002',
    referenceCode: 'BGD-1002',
    titleAr: 'دار مستقلة في المنصور',
    descriptionAr:
        'دار مستقلة في المنصور بمساحة واسعة وبناء حديث، حديقة أمامية وكراج للسيارات في منطقة هادئة وراقية.',
    propertyTypeAr: 'دار',
    purpose: Purpose.sale,
    priceAmount: 425000,
    priceCurrency: 'USD',
    bedrooms: 4,
    bathrooms: 3,
    areaSize: 300,
    districtAr: 'المنصور',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة دجلة للعقارات',
    isVerified: true,
    isFeatured: false,
    photoCount: 18,
    postedDaysAgo: 1,
    imageUrl:
        'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
  Listing(
    id: 'L-1003',
    referenceCode: 'BGD-1003',
    titleAr: 'شقة للإيجار مفروشة بالكامل',
    descriptionAr:
        'شقة مفروشة بالكامل للإيجار في زيونة، غرفتا نوم ومطبخ مجهّز، قريبة من الشارع الرئيسي والخدمات.',
    propertyTypeAr: 'شقة',
    purpose: Purpose.rent,
    priceAmount: 1200000,
    priceCurrency: 'IQD',
    bedrooms: 2,
    bathrooms: 1,
    areaSize: 95,
    districtAr: 'زيونة',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة المنصور العقارية',
    isVerified: false,
    isFeatured: false,
    photoCount: 9,
    postedDaysAgo: 6,
    imageUrl:
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
  Listing(
    id: 'L-1004',
    referenceCode: 'BGD-1004',
    titleAr: 'قطعة أرض سكنية زاوية',
    descriptionAr:
        'قطعة أرض سكنية زاوية في الجادرية، سند طابو صرف، مناسبة للبناء أو الاستثمار بموقع استراتيجي.',
    propertyTypeAr: 'قطعة أرض',
    purpose: Purpose.sale,
    priceAmount: 900000000,
    priceCurrency: 'IQD',
    bedrooms: 0,
    bathrooms: 0,
    areaSize: 400,
    districtAr: 'الجادرية',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة بغداد الحديثة',
    isVerified: true,
    isFeatured: true,
    photoCount: 6,
    postedDaysAgo: 12,
    imageUrl:
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
  Listing(
    id: 'L-1005',
    referenceCode: 'BGD-1005',
    titleAr: 'فيلا فاخرة مع حديقة',
    descriptionAr:
        'فيلا فاخرة مع حديقة ومسبح في حي الجامعة، خمس غرف نوم وتصميم عصري وتشطيب راقٍ.',
    propertyTypeAr: 'فيلا',
    purpose: Purpose.sale,
    priceAmount: 650000,
    priceCurrency: 'USD',
    bedrooms: 5,
    bathrooms: 4,
    areaSize: 500,
    districtAr: 'حي الجامعة',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة النخبة العقارية',
    isVerified: true,
    isFeatured: false,
    photoCount: 31,
    postedDaysAgo: 2,
    imageUrl:
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
  Listing(
    id: 'L-1006',
    referenceCode: 'BGD-1006',
    titleAr: 'محل تجاري على شارع رئيسي',
    descriptionAr:
        'محل تجاري على شارع رئيسي في الأعظمية بواجهة عريضة، مناسب لمختلف الأنشطة التجارية.',
    propertyTypeAr: 'محل تجاري',
    purpose: Purpose.rent,
    priceAmount: 3500000,
    priceCurrency: 'IQD',
    bedrooms: 0,
    bathrooms: 1,
    areaSize: 60,
    districtAr: 'الأعظمية',
    cityAr: 'بغداد',
    agencyNameAr: 'شركة دجلة للعقارات',
    isVerified: false,
    isFeatured: false,
    photoCount: 7,
    postedDaysAgo: 20,
    imageUrl:
        'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&h=600&fit=crop&auto=format',
    images: [
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&h=600&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&h=750&fit=crop&auto=format',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&h=750&fit=crop&auto=format',
    ],
  ),
];
