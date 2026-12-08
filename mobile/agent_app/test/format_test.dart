import 'package:agent_app/core/format.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('compact IQD keeps integer zeros, trims decimals', () {
    expect(Fmt.iqdShort(510000000), '510 مليون د.ع');
    expect(Fmt.iqdShort(2600000), '2.6 مليون د.ع');
    expect(Fmt.iqdShort(3100000000), '3.1 مليار د.ع');
    expect(Fmt.iqdShort(20000000), '20 مليون د.ع');
    expect(Fmt.iqd(1234567), '1,234,567 د.ع');
  });
}
