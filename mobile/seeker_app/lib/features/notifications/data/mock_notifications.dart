import '../domain/app_notification.dart';

/// Placeholder inbox until the push provider is wired. Real Baghdad content.
const List<AppNotification> kMockNotifications = [
  AppNotification(
    id: 'N-1',
    kind: NotificationKind.newProperty,
    title: 'عقار جديد في الكرادة',
    body: 'أضاف شركة النخبة العقارية شقة حديثة بإطلالة على دجلة.',
    daysAgo: 0,
  ),
  AppNotification(
    id: 'N-2',
    kind: NotificationKind.alert,
    title: 'تطابق مع تنبيهك',
    body: 'نشرت مجموعة الحرير العقارية عقاراً جديداً ضمن متابعتك.',
    daysAgo: 0,
  ),
  AppNotification(
    id: 'N-3',
    kind: NotificationKind.priceDrop,
    title: 'انخفاض في السعر',
    body: 'انخفض سعر فيلا في حي الجامعة بنسبة 5%.',
    daysAgo: 1,
  ),
  AppNotification(
    id: 'N-4',
    kind: NotificationKind.newProperty,
    title: 'عقار جديد من وسيط تتابعه',
    body: 'أضاف مروان العزاوي داراً مستقلة في المنصور.',
    daysAgo: 2,
    read: true,
  ),
  AppNotification(
    id: 'N-5',
    kind: NotificationKind.alert,
    title: 'مشروع جديد',
    body: 'أطلقت الرافدين للتطوير الحضري مشروعاً سكنياً جديداً في زيونة.',
    daysAgo: 5,
    read: true,
  ),
  AppNotification(
    id: 'N-6',
    kind: NotificationKind.system,
    title: 'مرحباً بك في شناشيل',
    body: 'استكشف أحدث العقارات الموثّقة في بغداد وسائر المحافظات.',
    daysAgo: 6,
    read: true,
  ),
];
