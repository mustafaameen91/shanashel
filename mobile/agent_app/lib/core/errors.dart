import 'api.dart';

/// One Arabic sentence for any failure: the server's own message when it sent one
/// (409 rule errors already arrive in Arabic), else a mapped code, else a generic line.
String errorText(Object e) {
  if (e is ApiException) {
    final m = e.message;
    if (m != null && m.trim().isNotEmpty && RegExp(r'[؀-ۿ]').hasMatch(m)) return m;
    return switch (e.code) {
      'network_error' => 'تعذّر الاتصال بالخادم. تحقّق من الشبكة وحاول مجدداً.',
      'unauthorized' => 'انتهت الجلسة. سجّل الدخول مجدداً.',
      'forbidden' || 'managers_only' => 'هذا الإجراء للمدير فقط.',
      'track_forbidden' => 'لا تملك صلاحية على هذا المسار.',
      'stage_locked' => 'مرحلة البداية والفوز والخسارة ثابتة ولا يمكن حذفها أو نقلها.',
      'stage_flags_locked' => 'مراحل البداية والفوز والخسارة ثابتة لكل مسار.',
      'stage_has_leads' => 'انقل الطلبات من هذه المرحلة أولاً.',
      'lost_reason_required' => 'اكتب سبب الخسارة.',
      'lead_not_found' => 'الطلب غير موجود أو لم يعد مسنداً إليك.',
      'client_not_found' => 'العميل غير موجود.',
      'no_eligible_agent' => 'لا يوجد موظف آخر متاح لهذا المسار.',
      'invalid_transition' => 'لا يمكن نقل المعاينة إلى هذه الحالة.',
      'invalid_body' => 'تحقّق من البيانات المدخلة.',
      _ => 'حدث خطأ غير متوقع. حاول مجدداً.',
    };
  }
  return 'حدث خطأ غير متوقع. حاول مجدداً.';
}
