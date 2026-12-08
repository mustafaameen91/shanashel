import 'package:flutter_test/flutter_test.dart';

import 'package:agent_app/features/jobs/job.dart';

void main() {
  test('Job.fromJson maps the agency listing shape', () {
    final job = Job.fromJson({
      'id': 'L1',
      'referenceCode': 'BGD-1',
      'titleAr': 'شقة',
      'propertyTypeAr': 'شقة',
      'districtAr': 'الكرادة',
      'cityAr': 'بغداد',
      'images': ['https://example.com/a.webp'],
    });
    expect(job.referenceCode, 'BGD-1');
    expect(job.imageUrl, 'https://example.com/a.webp');
  });
}
