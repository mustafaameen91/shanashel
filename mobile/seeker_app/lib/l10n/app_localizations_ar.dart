// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get alertsEmptyTitle => 'لا توجد تنبيهات بعد';

  @override
  String get alertsEmptyBody =>
      'احصل على تنبيه عندما ينشر وسيط أو مطوّر أو مشروع عقاراً جديداً.';

  @override
  String get alertCreate => 'إنشاء تنبيه';

  @override
  String get alertNewTitle => 'تنبيه جديد';

  @override
  String get alertTypeSectionLabel => 'نبّهني عن';

  @override
  String get alertTypeBroker => 'وسيط';

  @override
  String get alertTypeDeveloper => 'مطوّر';

  @override
  String get alertTypeProject => 'مشروع';

  @override
  String get alertChooseTarget => 'اختر واحداً';

  @override
  String get alertFrequencySectionLabel => 'عدد مرات التنبيه';

  @override
  String get freqDaily => 'كل يوم';

  @override
  String get freqEveryThreeDays => 'كل 3 أيام';

  @override
  String get freqWeekly => 'كل أسبوع';

  @override
  String get alertSave => 'حفظ التنبيه';

  @override
  String get alertCreated => 'تم إنشاء التنبيه';

  @override
  String get alertRemoved => 'تم حذف التنبيه';

  @override
  String get alertNewProperties => 'عقارات جديدة';

  @override
  String get navSearch => 'بحث';

  @override
  String get navSaved => 'المحفوظة';

  @override
  String get navEnquiries => 'استفساراتي';

  @override
  String get navAccount => 'حسابي';

  @override
  String get greetingWelcome => 'مرحباً بك';

  @override
  String get notificationsTitle => 'الإشعارات';

  @override
  String get notificationsEmptyTitle => 'لا توجد إشعارات';

  @override
  String get notificationsEmptyBody =>
      'لا جديد حالياً. ستظهر التنبيهات الجديدة هنا.';

  @override
  String get markAllRead => 'تعليم الكل كمقروء';

  @override
  String get cityBaghdad => 'بغداد';

  @override
  String get searchHint => 'ابحث عن عقار، منطقة، أو شركة';

  @override
  String get featuredTitle => 'أهم العقارات';

  @override
  String get viewAll => 'عرض الكل';

  @override
  String resultsCount(String count) {
    return '$count نتيجة';
  }

  @override
  String get noResultsTitle => 'لا توجد نتائج';

  @override
  String get noResultsMsg => 'جرّب فئة أخرى أو وسّع نطاق البحث.';

  @override
  String get showAllCategories => 'عرض كل الفئات';

  @override
  String get loadErrorTitle => 'تعذّر تحميل النتائج';

  @override
  String get loadErrorMsg => 'تحقّق من اتصالك وحاول مرة أخرى.';

  @override
  String get retry => 'إعادة المحاولة';

  @override
  String get comingSoon => 'هذه الميزة قريباً';

  @override
  String get categoryAll => 'الكل';

  @override
  String get categoryApartment => 'شقة';

  @override
  String get categoryHouse => 'دار';

  @override
  String get categoryVilla => 'فيلا';

  @override
  String get categoryLand => 'أرض';

  @override
  String get categoryShop => 'محل';

  @override
  String get forSale => 'للبيع';

  @override
  String get forRent => 'للإيجار';

  @override
  String get filtersTitle => 'الفلاتر';

  @override
  String get filterPurpose => 'الغرض';

  @override
  String get filterAny => 'الكل';

  @override
  String get filterPrice => 'السعر';

  @override
  String get filterPriceMin => 'من';

  @override
  String get filterPriceMax => 'إلى';

  @override
  String get filterBedrooms => 'غرف النوم';

  @override
  String get filterBathrooms => 'الحمّامات';

  @override
  String get filterLocation => 'الموقع';

  @override
  String get filterVerifiedOnly => 'العقارات الموثّقة فقط';

  @override
  String get filterSort => 'الترتيب';

  @override
  String get sortRelevance => 'الأكثر صلة';

  @override
  String get sortNewest => 'الأحدث';

  @override
  String get sortPriceAsc => 'السعر: من الأقل للأعلى';

  @override
  String get sortPriceDesc => 'السعر: من الأعلى للأقل';

  @override
  String get filterReset => 'مسح';

  @override
  String get filterShowResults => 'عرض النتائج';

  @override
  String bedroomsCount(String count) {
    return '$count غرف';
  }

  @override
  String bathroomsCount(String count) {
    return '$count حمام';
  }

  @override
  String get areaUnit => 'م²';

  @override
  String get areaUnitImperial => 'قدم²';

  @override
  String get call => 'اتصل';

  @override
  String get whatsapp => 'واتساب';

  @override
  String get channelCall => 'اتصال';

  @override
  String get channelWhatsapp => 'واتساب';

  @override
  String get channelMessage => 'رسالة';

  @override
  String enquiryLogged(String channel) {
    return 'تم تسجيل استفسارك عبر $channel';
  }

  @override
  String get freshToday => 'اليوم';

  @override
  String get freshDay => 'منذ يوم';

  @override
  String get freshTwoDays => 'منذ يومين';

  @override
  String freshDays(String count) {
    return 'منذ $count أيام';
  }

  @override
  String get tabGallery => 'المعرض';

  @override
  String get tabDescription => 'الوصف';

  @override
  String get tabAmenities => 'المزايا';

  @override
  String get tabPrices => 'السعر';

  @override
  String get tabDetails => 'التفاصيل';

  @override
  String get tabRegulatory => 'التنظيمية';

  @override
  String get tabAgent => 'الوسيط';

  @override
  String get tabLocation => 'الموقع';

  @override
  String get available => 'متاح';

  @override
  String get statArea => 'المساحة';

  @override
  String get statRooms => 'غرف';

  @override
  String get statBaths => 'حمامات';

  @override
  String get statPerM2 => 'لكل م²';

  @override
  String get statPerSqft => 'لكل قدم²';

  @override
  String get descriptionTitle => 'الوصف';

  @override
  String get readMore => 'عرض الوصف الكامل';

  @override
  String get readLess => 'عرض أقل';

  @override
  String get amenitiesTitle => 'المزايا';

  @override
  String showAllAmenities(String count) {
    return 'إظهار كافة وسائل الراحة ($count)';
  }

  @override
  String get amFurnished => 'مفروشة';

  @override
  String get amAc => 'تكييف مركزي';

  @override
  String get amCloset => 'خزائن حائط';

  @override
  String get amSecurity => 'حارس أمن';

  @override
  String get amGym => 'صالة رياضة مشتركة';

  @override
  String get amParking => 'موقف مغطى';

  @override
  String get amElevator => 'مصعد';

  @override
  String get amPool => 'مسبح مشترك';

  @override
  String get amGarden => 'حديقة';

  @override
  String get pricesTitle => 'السعر';

  @override
  String get pricesSoon => 'تحليل الأسعار واتجاهات السوق يتوفر قريباً';

  @override
  String get detailsTitle => 'تفاصيل العقار';

  @override
  String get fieldType => 'نوع العقار';

  @override
  String get fieldBedrooms => 'عدد غرف النوم';

  @override
  String get fieldBathrooms => 'الحمامات';

  @override
  String get fieldPricePerM2 => 'السعر لكل م²';

  @override
  String get fieldPricePerSqft => 'السعر لكل قدم²';

  @override
  String get fieldArea => 'مساحة العقار';

  @override
  String get fieldFurnishing => 'الفرش';

  @override
  String get fieldAvailableFrom => 'متاح من';

  @override
  String get furnished => 'مفروشة';

  @override
  String get now => 'الآن';

  @override
  String get regulatoryTitle => 'المعلومات التنظيمية';

  @override
  String get fieldReference => 'مرجع';

  @override
  String get fieldPublished => 'نُشر';

  @override
  String get fieldPermit => 'تصريح (مضمون)';

  @override
  String get fieldAgentLicense => 'رخصة الوسيط';

  @override
  String get agentTitle => 'المقدمة من';

  @override
  String reviewsCount(String count) {
    return '$count تقييم';
  }

  @override
  String get agentDeals => 'الصفقات';

  @override
  String get agentLanguages => 'اللغات';

  @override
  String get agentResponse => 'يستجيب خلال 5 دقائق';

  @override
  String get agentLanguagesValue => 'العربية، الإنجليزية';

  @override
  String get viewOnMap => 'مشاهدة على الخريطة';

  @override
  String get propertyNotFound => 'العقار غير موجود';

  @override
  String get savedTitle => 'المحفوظة';

  @override
  String savedCount(String count) {
    return '$count عقار محفوظ';
  }

  @override
  String get savedEmptyTitle => 'لا توجد عقارات محفوظة';

  @override
  String get savedEmptyMsg =>
      'اضغط على القلب في أي عقار لحفظه هنا والعودة إليه لاحقاً.';

  @override
  String get enquiriesTitle => 'استفساراتي';

  @override
  String get enquiriesEmptyTitle => 'لا توجد استفسارات بعد';

  @override
  String get enquiriesEmptyMsg =>
      'عند تواصلك مع شركة عقارية، ستظهر استفساراتك هنا لمتابعتها.';

  @override
  String get accountTitle => 'الحساب';

  @override
  String get signInSubtitle =>
      'احفظ عمليات البحث والعقارات المحفوظة، والمزيد من المزايا.';

  @override
  String get createAccountLogin => 'إنشاء حساب / الدخول';

  @override
  String get authLogin => 'تسجيل الدخول';

  @override
  String get authRegister => 'إنشاء حساب';

  @override
  String get authWelcome => 'مرحباً بك في شناشيل';

  @override
  String get authNameLabel => 'الاسم الكامل';

  @override
  String get authNameHint => 'اسمك';

  @override
  String get authPhoneLabel => 'رقم الهاتف';

  @override
  String get authContinue => 'متابعة';

  @override
  String get authTerms => 'بمتابعتك فإنك توافق على الشروط وسياسة الخصوصية.';

  @override
  String get authComingSoon => 'سنرسل لك رمز التحقق عند تفعيل الحسابات.';

  @override
  String get authInvalidPhone => 'أدخل رقم هاتف صحيح';

  @override
  String get authNetworkError => 'تعذّر الاتصال. حاول مرة أخرى.';

  @override
  String get otpTitle => 'تأكيد رقمك';

  @override
  String otpSubtitle(String phone) {
    return 'أدخل الرمز المكوّن من 6 أرقام المُرسل إلى $phone';
  }

  @override
  String get otpVerify => 'تأكيد';

  @override
  String get otpResend => 'إعادة إرسال الرمز';

  @override
  String otpDevHint(String code) {
    return 'رمز التطوير: $code';
  }

  @override
  String get otpInvalid => 'الرمز غير صحيح أو منتهي الصلاحية';

  @override
  String get signedIn => 'تم تسجيل الدخول';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get prefLanguage => 'اللغة';

  @override
  String get prefCountry => 'البلد';

  @override
  String get prefUnit => 'وحدة القياس';

  @override
  String get prefNotifications => 'الإشعارات';

  @override
  String get toolFindBroker => 'ابحث عن وسيط عقاري';

  @override
  String get toolCalculator => 'حاسبة مقارنة تأجير وشراء العقارات';

  @override
  String get toolSavedAlerts => 'تنبيهات البحث المحفوظة';

  @override
  String get toolFindDevelopers => 'البحث عن المطورين';

  @override
  String get toolBlogs => 'المدونات';

  @override
  String get aboutUs => 'من نحن';

  @override
  String get appName => 'شناشيل';

  @override
  String get appTagline => 'سوق العقارات الأول في العراق';

  @override
  String get aboutSectionTitle => 'عن التطبيق';

  @override
  String get aboutBody =>
      'يجمع شناشيل سوق العقارات في العراق بمكانٍ واحد — تصفّح العقارات الموثّقة للبيع والإيجار، واستكشف المشاريع الجديدة، وتواصل مع وسطاء ومطوّرين موثوقين في بغداد وسائر المحافظات. صُمّم بالعربية أولاً، ليناسب طريقة العراقيين في البحث عن بيت.\n\nيستلهم الاسم من الشناشيل: النوافذ الخشبية المزخرفة التي تزيّن بيوت بغداد القديمة — رمزٌ للبيت والحِرفة والانتماء.';

  @override
  String get versionLabel => 'الإصدار';

  @override
  String get aboutMadeIn => 'صُنع في بغداد';

  @override
  String get aboutRights => '© 2026 شناشيل. جميع الحقوق محفوظة.';

  @override
  String get rateUs => 'قم بتقييمنا';

  @override
  String get needHelp => 'تحتاج مساعدة؟';

  @override
  String get helpWhatsapp => 'الدردشة عبر واتساب';

  @override
  String get helpCall => 'اتصل بنا';

  @override
  String get helpLaunchError => 'تعذّر فتح التطبيق';

  @override
  String get contactWhatsappGreeting =>
      'مرحباً، أنا مهتم بعقار معروض على تطبيق شناشيل.';

  @override
  String get valueArabic => 'العربية';

  @override
  String get valueEnglish => 'English';

  @override
  String get valueIraq => 'العراق';

  @override
  String get valueMetric => 'متري (م²)';

  @override
  String get valueImperial => 'إمبراطوري (قدم²)';

  @override
  String get chooseUnit => 'اختر وحدة القياس';

  @override
  String get chooseLanguage => 'اختر اللغة';

  @override
  String get currencyIqd => 'د.ع';

  @override
  String get currencyUsd => '\$';

  @override
  String get brokerSearchHint => 'ابحث عن وسيط أو شركة';

  @override
  String get brokersNoResults => 'لا يوجد وسطاء مطابقون';

  @override
  String get superAgent => 'وكيل مميّز';

  @override
  String get brokerListingsLabel => 'الإعلانات';

  @override
  String get brokerProfileTitle => 'الوسيط';

  @override
  String get brokerPropertiesTitle => 'عقارات الوسيط';

  @override
  String get brokerReviewsLabel => 'التقييمات';

  @override
  String brokerPropertiesCount(String count) {
    return '$count عقار';
  }

  @override
  String get developerSearchHint => 'ابحث عن مطوّر عقاري';

  @override
  String get developersNoResults => 'لا يوجد مطوّرون مطابقون';

  @override
  String get developerProfileTitle => 'المطوّر العقاري';

  @override
  String get developerProjectsLabel => 'المشاريع';

  @override
  String get developerUnitsLabel => 'الوحدات';

  @override
  String get developerVerified => 'مطوّر موثّق';

  @override
  String developerEstablished(String year) {
    return 'تأسّست عام $year';
  }

  @override
  String get developerPropertiesTitle => 'العقارات المتاحة';

  @override
  String developerPropertiesCount(String count) {
    return '$count عقار';
  }

  @override
  String get developerProjectsTitle => 'المشاريع';

  @override
  String projectUnitsCount(String count) {
    return '$count وحدة';
  }

  @override
  String get projectStatusReady => 'جاهز';

  @override
  String get projectStatusOffPlan => 'قيد الإنشاء';

  @override
  String get requestViewing => 'اطلب معاينة';

  @override
  String get myViewings => 'معايناتي';

  @override
  String get viewingBookTitle => 'طلب معاينة';

  @override
  String get viewingWhen => 'اختر الموعد';

  @override
  String get viewingNoteHint => 'ملاحظة للشركة (اختياري)';

  @override
  String get viewingSubmit => 'إرسال الطلب';

  @override
  String get viewingSentMsg => 'تم إرسال طلب المعاينة';

  @override
  String get viewingSignInNeeded => 'سجّل الدخول لطلب معاينة';

  @override
  String get viewingEmptyTitle => 'لا توجد معاينات';

  @override
  String get viewingEmptyHint => 'اطلب معاينة لأي عقار وستظهر هنا';

  @override
  String get viewingCancelAction => 'إلغاء الطلب';

  @override
  String get viewingLoadError => 'تعذّر تحميل المعاينات';

  @override
  String get viewingAgencyNoteLabel => 'ملاحظة الشركة';

  @override
  String get viewingStatusRequested => 'بانتظار التأكيد';

  @override
  String get viewingStatusConfirmed => 'مؤكّد';

  @override
  String get viewingStatusRescheduled => 'أُعيدت جدولته';

  @override
  String get viewingStatusCompleted => 'مكتمل';

  @override
  String get viewingStatusNoShow => 'لم تحضر';

  @override
  String get viewingStatusCancelled => 'ملغى';

  @override
  String get viewingStatusRejected => 'مرفوض';

  @override
  String get reportListing => 'الإبلاغ عن هذا الإعلان';

  @override
  String get reportTitle => 'الإبلاغ عن إعلان';

  @override
  String get reportReason => 'سبب الإبلاغ';

  @override
  String get reportNoteHint => 'تفاصيل إضافية (اختياري)';

  @override
  String get reportSend => 'إرسال البلاغ';

  @override
  String get reportSent => 'تم إرسال البلاغ، شكراً لك';

  @override
  String get reasonDuplicate => 'إعلان مكرر';

  @override
  String get reasonUnavailable => 'العقار غير متاح';

  @override
  String get reasonMisleading => 'معلومات مضللة';

  @override
  String get reasonMedia => 'صور غير صحيحة';

  @override
  String get reasonOther => 'أخرى';

  @override
  String get support => 'الدعم والمساعدة';

  @override
  String get supportTitle => 'الدعم والشكاوى';

  @override
  String get supportEmptyTitle => 'لا توجد طلبات';

  @override
  String get supportEmptyHint => 'أرسل استفساراً أو شكوى وسيظهر هنا';

  @override
  String get newRequest => 'طلب جديد';

  @override
  String get ticketSubject => 'الموضوع';

  @override
  String get ticketBody => 'اكتب رسالتك';

  @override
  String get ticketSend => 'إرسال';

  @override
  String get teamReply => 'رد الفريق';

  @override
  String get ticketStatusOpen => 'مفتوحة';

  @override
  String get ticketStatusInProgress => 'قيد المعالجة';

  @override
  String get ticketStatusResolved => 'محلولة';

  @override
  String get ticketStatusClosed => 'مغلقة';

  @override
  String get privacyPolicy => 'سياسة الخصوصية';

  @override
  String get termsOfUse => 'شروط الاستخدام';

  @override
  String get legalLoadError => 'تعذّر تحميل الصفحة';

  @override
  String get consentTitle => 'تحديث على الشروط';

  @override
  String get consentBody =>
      'قمنا بتحديث الشروط وسياسة الخصوصية. يرجى الاطلاع والموافقة للمتابعة.';

  @override
  String get consentAgree => 'أوافق';

  @override
  String get consentReadTerms => 'قراءة شروط الاستخدام';

  @override
  String get consentReadPrivacy => 'قراءة سياسة الخصوصية';

  @override
  String get compareTitle => 'المقارنة';

  @override
  String compareBar(String count) {
    return 'قارن ($count)';
  }

  @override
  String get compareClear => 'مسح';

  @override
  String get compareEmpty => 'أضف عقارات للمقارنة';

  @override
  String get compareEmptyHint =>
      'اضغط على أيقونة المقارنة في أي عقار لإضافته هنا (حتى 4).';

  @override
  String get compareFull => 'يمكنك مقارنة 4 عقارات كحد أقصى';

  @override
  String get compareAdded => 'أُضيف للمقارنة';

  @override
  String get compareRemoved => 'أُزيل من المقارنة';

  @override
  String get compareRowType => 'النوع';

  @override
  String get compareRowPurpose => 'الغرض';

  @override
  String get compareRowPrice => 'السعر';

  @override
  String get compareRowArea => 'المساحة';

  @override
  String get compareRowBeds => 'غرف النوم';

  @override
  String get compareRowBaths => 'الحمّامات';

  @override
  String get compareRowDistrict => 'المنطقة';

  @override
  String get compareRowAgency => 'الشركة';

  @override
  String get compareRowVerified => 'موثّق';

  @override
  String get priceDropped => 'انخفض السعر';

  @override
  String get similarTitle => 'عقارات مشابهة';

  @override
  String get recommendedTitle => 'مختارة لك';

  @override
  String get editName => 'الاسم';

  @override
  String get editNameHint => 'أدخل اسمك';

  @override
  String get nameUpdated => 'تم تحديث الاسم';

  @override
  String get changeNumber => 'تغيير رقم الهاتف';

  @override
  String get changeNumberTitle => 'تغيير الرقم';

  @override
  String get newNumberLabel => 'الرقم الجديد';

  @override
  String get sendCode => 'إرسال الرمز';

  @override
  String enterCodeSentTo(String phone) {
    return 'أدخل الرمز المُرسَل إلى $phone';
  }

  @override
  String get verifyAndChange => 'تأكيد وتغيير';

  @override
  String get numberChanged => 'تم تغيير الرقم بنجاح';

  @override
  String get numberTaken => 'الرقم مستخدم من قبل حساب آخر';

  @override
  String get sameNumber => 'هذا هو رقمك الحالي';

  @override
  String get deleteAccount => 'حذف الحساب';

  @override
  String get deleteAccountWarning =>
      'سيؤدي حذف حسابك إلى إزالة بياناتك المحفوظة (المفضّلة، التنبيهات، المعاينات) نهائياً. لا يمكن التراجع.';

  @override
  String get deleteAccountConfirm => 'حذف نهائي';

  @override
  String get deleteAccountDone => 'تم حذف حسابك';

  @override
  String get save => 'حفظ';

  @override
  String get cancel => 'إلغاء';

  @override
  String get actionFailed => 'تعذّر إتمام العملية';

  @override
  String get paymentPlansTitle => 'خطط التقسيط';

  @override
  String get buildingsTitle => 'المباني والوحدات';

  @override
  String get unitAvailable => 'متاح';

  @override
  String get unitReserved => 'محجوز';

  @override
  String get unitSold => 'مُباع';

  @override
  String downPaymentLabel(String pct) {
    return 'المقدم $pct٪';
  }

  @override
  String get monthlyLabel => 'القسط الشهري';

  @override
  String monthsLabel(String n) {
    return '$n شهر';
  }

  @override
  String floorLabel(String n) {
    return 'الطابق $n';
  }

  @override
  String buildingUnitsLabel(String available, String total) {
    return '$available متاح من $total';
  }

  @override
  String developerByLabel(String name) {
    return 'المطوّر: $name';
  }

  @override
  String get inventoryEmpty => 'لا توجد وحدات متاحة بعد';

  @override
  String get featuredBadge => 'مميّز';

  @override
  String get contactUnavailable =>
      'تعذّر الوصول إلى المكتب حالياً، حاول مجدداً';

  @override
  String get notificationsSignInTitle => 'سجّل الدخول لمتابعة التحديثات';

  @override
  String get notificationsSignInBody =>
      'تظهر هنا تحديثات المعاينات وانخفاض أسعار العقارات المحفوظة وردود الدعم.';

  @override
  String get verifiedLabel => 'موثّق';

  @override
  String get tabOverview => 'نظرة عامة';

  @override
  String get tabAgency => 'المكتب';

  @override
  String get agencyTitle => 'معروض من قبل';

  @override
  String get reserved => 'محجوز';

  @override
  String priceDropPct(String pct) {
    return 'انخفض السعر $pct٪';
  }

  @override
  String get statPhotos => 'صور';

  @override
  String get fieldPrice => 'السعر';

  @override
  String get fieldPreviousPrice => 'السعر السابق';

  @override
  String get fieldPriceDrop => 'مقدار التخفيض';

  @override
  String get fieldPurpose => 'الغرض';

  @override
  String get fieldDistrict => 'المنطقة';

  @override
  String agencyListingsCount(String count) {
    return '$count عقار معروض';
  }

  @override
  String agencyLicense(String number) {
    return 'رخصة رقم $number';
  }

  @override
  String get agencyViewListings => 'عرض عقارات المكتب';

  @override
  String get locationApproxNote => 'يشارك المكتب العنوان الدقيق عند التواصل.';

  @override
  String agencyListingsTitle(String count) {
    return 'العقارات ($count)';
  }

  @override
  String get agencyNoListings => 'لا توجد عقارات معروضة حالياً';

  @override
  String get allListingsTitle => 'كل العقارات';

  @override
  String get unitBillion => 'مليار';

  @override
  String get unitMillion => 'مليون';

  @override
  String get unitThousand => 'ألف';

  @override
  String get viewingRescheduleNote => 'اقتراح المكتب';

  @override
  String get viewingRejectReason => 'سبب الرفض';

  @override
  String get browseListings => 'تصفّح العقارات';
}
