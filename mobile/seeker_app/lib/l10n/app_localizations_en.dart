// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get alertsEmptyTitle => 'No alerts yet';

  @override
  String get alertsEmptyBody =>
      'Get notified when a broker, developer, or project posts a new property.';

  @override
  String get alertCreate => 'Create alert';

  @override
  String get alertNewTitle => 'New alert';

  @override
  String get alertTypeSectionLabel => 'Notify me about';

  @override
  String get alertTypeBroker => 'Broker';

  @override
  String get alertTypeDeveloper => 'Developer';

  @override
  String get alertTypeProject => 'Project';

  @override
  String get alertChooseTarget => 'Choose one';

  @override
  String get alertFrequencySectionLabel => 'How often';

  @override
  String get freqDaily => 'Every day';

  @override
  String get freqEveryThreeDays => 'Every 3 days';

  @override
  String get freqWeekly => 'Every week';

  @override
  String get alertSave => 'Save alert';

  @override
  String get alertCreated => 'Alert created';

  @override
  String get alertRemoved => 'Alert removed';

  @override
  String get alertNewProperties => 'New properties';

  @override
  String get navSearch => 'Search';

  @override
  String get navSaved => 'Saved';

  @override
  String get navEnquiries => 'Enquiries';

  @override
  String get navAccount => 'Account';

  @override
  String get greetingWelcome => 'Welcome';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get notificationsEmptyTitle => 'No notifications';

  @override
  String get notificationsEmptyBody =>
      'You\'re all caught up. New alerts will show up here.';

  @override
  String get markAllRead => 'Mark all read';

  @override
  String get cityBaghdad => 'Baghdad';

  @override
  String get searchHint => 'Search for a property, area, or agency';

  @override
  String get featuredTitle => 'Top Properties';

  @override
  String get viewAll => 'View all';

  @override
  String resultsCount(String count) {
    return '$count results';
  }

  @override
  String get noResultsTitle => 'No results';

  @override
  String get noResultsMsg => 'Try another category or widen your search.';

  @override
  String get showAllCategories => 'Show all categories';

  @override
  String get loadErrorTitle => 'Couldn\'t load results';

  @override
  String get loadErrorMsg => 'Check your connection and try again.';

  @override
  String get retry => 'Try again';

  @override
  String get comingSoon => 'This feature is coming soon';

  @override
  String get categoryAll => 'All';

  @override
  String get categoryApartment => 'Apartment';

  @override
  String get categoryHouse => 'House';

  @override
  String get categoryVilla => 'Villa';

  @override
  String get categoryLand => 'Land';

  @override
  String get categoryShop => 'Shop';

  @override
  String get forSale => 'For sale';

  @override
  String get forRent => 'For rent';

  @override
  String get filtersTitle => 'Filters';

  @override
  String get filterPurpose => 'Purpose';

  @override
  String get filterAny => 'Any';

  @override
  String get filterPrice => 'Price';

  @override
  String get filterPriceMin => 'Min';

  @override
  String get filterPriceMax => 'Max';

  @override
  String get filterBedrooms => 'Bedrooms';

  @override
  String get filterBathrooms => 'Bathrooms';

  @override
  String get filterLocation => 'Location';

  @override
  String get filterVerifiedOnly => 'Verified listings only';

  @override
  String get filterSort => 'Sort by';

  @override
  String get sortRelevance => 'Relevance';

  @override
  String get sortNewest => 'Newest';

  @override
  String get sortPriceAsc => 'Price: low to high';

  @override
  String get sortPriceDesc => 'Price: high to low';

  @override
  String get filterReset => 'Reset';

  @override
  String get filterShowResults => 'Show results';

  @override
  String bedroomsCount(String count) {
    return '$count rooms';
  }

  @override
  String bathroomsCount(String count) {
    return '$count baths';
  }

  @override
  String get areaUnit => 'm²';

  @override
  String get areaUnitImperial => 'ft²';

  @override
  String get call => 'Call';

  @override
  String get whatsapp => 'WhatsApp';

  @override
  String get channelCall => 'Call';

  @override
  String get channelWhatsapp => 'WhatsApp';

  @override
  String get channelMessage => 'Message';

  @override
  String enquiryLogged(String channel) {
    return 'Your enquiry via $channel was logged';
  }

  @override
  String get freshToday => 'Today';

  @override
  String get freshDay => '1 day ago';

  @override
  String get freshTwoDays => '2 days ago';

  @override
  String freshDays(String count) {
    return '$count days ago';
  }

  @override
  String get tabGallery => 'Gallery';

  @override
  String get tabDescription => 'Description';

  @override
  String get tabAmenities => 'Amenities';

  @override
  String get tabPrices => 'Price';

  @override
  String get tabDetails => 'Details';

  @override
  String get tabRegulatory => 'Regulatory';

  @override
  String get tabAgent => 'Agent';

  @override
  String get tabLocation => 'Location';

  @override
  String get available => 'Available';

  @override
  String get statArea => 'Area';

  @override
  String get statRooms => 'Rooms';

  @override
  String get statBaths => 'Baths';

  @override
  String get statPerM2 => 'per m²';

  @override
  String get statPerSqft => 'per ft²';

  @override
  String get descriptionTitle => 'Description';

  @override
  String get readMore => 'Read more';

  @override
  String get readLess => 'Show less';

  @override
  String get amenitiesTitle => 'Amenities';

  @override
  String showAllAmenities(String count) {
    return 'Show all amenities ($count)';
  }

  @override
  String get amFurnished => 'Furnished';

  @override
  String get amAc => 'Central A/C';

  @override
  String get amCloset => 'Built-in wardrobes';

  @override
  String get amSecurity => 'Security';

  @override
  String get amGym => 'Shared gym';

  @override
  String get amParking => 'Covered parking';

  @override
  String get amElevator => 'Elevator';

  @override
  String get amPool => 'Shared pool';

  @override
  String get amGarden => 'Garden';

  @override
  String get pricesTitle => 'Price';

  @override
  String get pricesSoon => 'Price and market trend analysis is coming soon';

  @override
  String get detailsTitle => 'Property details';

  @override
  String get fieldType => 'Property type';

  @override
  String get fieldBedrooms => 'Bedrooms';

  @override
  String get fieldBathrooms => 'Bathrooms';

  @override
  String get fieldPricePerM2 => 'Price per m²';

  @override
  String get fieldPricePerSqft => 'Price per ft²';

  @override
  String get fieldArea => 'Property area';

  @override
  String get fieldFurnishing => 'Furnishing';

  @override
  String get fieldAvailableFrom => 'Available from';

  @override
  String get furnished => 'Furnished';

  @override
  String get now => 'Now';

  @override
  String get regulatoryTitle => 'Regulatory information';

  @override
  String get fieldReference => 'Reference';

  @override
  String get fieldPublished => 'Published';

  @override
  String get fieldPermit => 'Permit (verified)';

  @override
  String get fieldAgentLicense => 'Agent license';

  @override
  String get agentTitle => 'Presented by';

  @override
  String reviewsCount(String count) {
    return '$count reviews';
  }

  @override
  String get agentDeals => 'Deals';

  @override
  String get agentLanguages => 'Languages';

  @override
  String get agentResponse => 'Responds within 5 minutes';

  @override
  String get agentLanguagesValue => 'Arabic, English';

  @override
  String get viewOnMap => 'View on map';

  @override
  String get propertyNotFound => 'Property not found';

  @override
  String get savedTitle => 'Saved';

  @override
  String savedCount(String count) {
    return '$count saved properties';
  }

  @override
  String get savedEmptyTitle => 'No saved properties';

  @override
  String get savedEmptyMsg =>
      'Tap the heart on any property to save it here for later.';

  @override
  String get enquiriesTitle => 'Enquiries';

  @override
  String get enquiriesEmptyTitle => 'No enquiries yet';

  @override
  String get enquiriesEmptyMsg =>
      'When you contact an agency, your enquiries appear here.';

  @override
  String get accountTitle => 'Account';

  @override
  String get signInSubtitle => 'Save your searches and favourites, and more.';

  @override
  String get createAccountLogin => 'Create account / Sign in';

  @override
  String get authLogin => 'Sign in';

  @override
  String get authRegister => 'Create account';

  @override
  String get authWelcome => 'Welcome to Shnasheel';

  @override
  String get authNameLabel => 'Full name';

  @override
  String get authNameHint => 'Your name';

  @override
  String get authPhoneLabel => 'Phone number';

  @override
  String get authContinue => 'Continue';

  @override
  String get authTerms =>
      'By continuing you agree to our Terms and Privacy Policy.';

  @override
  String get authComingSoon =>
      'We\'ll send a verification code once accounts go live.';

  @override
  String get authInvalidPhone => 'Enter a valid phone number';

  @override
  String get authNetworkError => 'Couldn\'t connect. Please try again.';

  @override
  String get otpTitle => 'Verify your number';

  @override
  String otpSubtitle(String phone) {
    return 'Enter the 6-digit code sent to $phone';
  }

  @override
  String get otpVerify => 'Verify';

  @override
  String get otpResend => 'Resend code';

  @override
  String otpDevHint(String code) {
    return 'Dev code: $code';
  }

  @override
  String get otpInvalid => 'Incorrect or expired code';

  @override
  String get signedIn => 'Signed in';

  @override
  String get signOut => 'Sign out';

  @override
  String get prefLanguage => 'Language';

  @override
  String get prefCountry => 'Country';

  @override
  String get prefUnit => 'Measurement unit';

  @override
  String get prefNotifications => 'Notifications';

  @override
  String get toolFindBroker => 'Find a broker';

  @override
  String get toolCalculator => 'Rent vs buy calculator';

  @override
  String get toolSavedAlerts => 'Saved search alerts';

  @override
  String get toolFindDevelopers => 'Find developers';

  @override
  String get toolBlogs => 'Blogs';

  @override
  String get aboutUs => 'About us';

  @override
  String get appName => 'Shnasheel';

  @override
  String get appTagline => 'Iraq\'s real estate marketplace';

  @override
  String get aboutSectionTitle => 'About the app';

  @override
  String get aboutBody =>
      'Shnasheel brings Iraq\'s property market into one place — browse verified homes for sale and rent, explore new developments, and reach trusted brokers and developers across Baghdad and beyond. Built Arabic-first, for the way Iraq looks for a home.\n\nThe name honours the shanashil: the carved wooden bay windows that crown Baghdad\'s old houses — a symbol of home, craft, and belonging.';

  @override
  String get versionLabel => 'Version';

  @override
  String get aboutMadeIn => 'Made in Baghdad';

  @override
  String get aboutRights => '© 2026 Shnasheel. All rights reserved.';

  @override
  String get rateUs => 'Rate us';

  @override
  String get needHelp => 'Need help?';

  @override
  String get helpWhatsapp => 'Chat on WhatsApp';

  @override
  String get helpCall => 'Call us';

  @override
  String get helpLaunchError => 'Couldn\'t open the app';

  @override
  String get contactWhatsappGreeting =>
      'Hello, I\'m interested in a property on Shnasheel.';

  @override
  String get valueArabic => 'العربية';

  @override
  String get valueEnglish => 'English';

  @override
  String get valueIraq => 'Iraq';

  @override
  String get valueMetric => 'Metric (m²)';

  @override
  String get valueImperial => 'Imperial (ft²)';

  @override
  String get chooseUnit => 'Choose measurement unit';

  @override
  String get chooseLanguage => 'Choose language';

  @override
  String get currencyIqd => 'IQD';

  @override
  String get currencyUsd => '\$';

  @override
  String get brokerSearchHint => 'Search for a broker or agency';

  @override
  String get brokersNoResults => 'No brokers found';

  @override
  String get superAgent => 'SuperAgent';

  @override
  String get brokerListingsLabel => 'Listings';

  @override
  String get brokerProfileTitle => 'Broker';

  @override
  String get brokerPropertiesTitle => 'Broker\'s properties';

  @override
  String get brokerReviewsLabel => 'Reviews';

  @override
  String brokerPropertiesCount(String count) {
    return '$count properties';
  }

  @override
  String get developerSearchHint => 'Search for a developer';

  @override
  String get developersNoResults => 'No developers found';

  @override
  String get developerProfileTitle => 'Developer';

  @override
  String get developerProjectsLabel => 'Projects';

  @override
  String get developerUnitsLabel => 'Units';

  @override
  String get developerVerified => 'Verified developer';

  @override
  String developerEstablished(String year) {
    return 'Established $year';
  }

  @override
  String get developerPropertiesTitle => 'Available properties';

  @override
  String developerPropertiesCount(String count) {
    return '$count properties';
  }

  @override
  String get developerProjectsTitle => 'Projects';

  @override
  String projectUnitsCount(String count) {
    return '$count units';
  }

  @override
  String get projectStatusReady => 'Ready';

  @override
  String get projectStatusOffPlan => 'Off-plan';

  @override
  String get requestViewing => 'Request a viewing';

  @override
  String get myViewings => 'My viewings';

  @override
  String get viewingBookTitle => 'Request a viewing';

  @override
  String get viewingWhen => 'Choose a time';

  @override
  String get viewingNoteHint => 'Note to the agency (optional)';

  @override
  String get viewingSubmit => 'Send request';

  @override
  String get viewingSentMsg => 'Viewing request sent';

  @override
  String get viewingSignInNeeded => 'Sign in to request a viewing';

  @override
  String get viewingEmptyTitle => 'No viewings yet';

  @override
  String get viewingEmptyHint =>
      'Request a viewing on any property and it\'ll appear here';

  @override
  String get viewingCancelAction => 'Cancel request';

  @override
  String get viewingLoadError => 'Couldn\'t load viewings';

  @override
  String get viewingAgencyNoteLabel => 'Agency note';

  @override
  String get viewingStatusRequested => 'Awaiting confirmation';

  @override
  String get viewingStatusConfirmed => 'Confirmed';

  @override
  String get viewingStatusRescheduled => 'Rescheduled';

  @override
  String get viewingStatusCompleted => 'Completed';

  @override
  String get viewingStatusNoShow => 'Missed';

  @override
  String get viewingStatusCancelled => 'Cancelled';

  @override
  String get viewingStatusRejected => 'Rejected';

  @override
  String get reportListing => 'Report this listing';

  @override
  String get reportTitle => 'Report a listing';

  @override
  String get reportReason => 'Reason';

  @override
  String get reportNoteHint => 'More details (optional)';

  @override
  String get reportSend => 'Send report';

  @override
  String get reportSent => 'Report sent — thank you';

  @override
  String get reasonDuplicate => 'Duplicate listing';

  @override
  String get reasonUnavailable => 'Property unavailable';

  @override
  String get reasonMisleading => 'Misleading information';

  @override
  String get reasonMedia => 'Incorrect photos';

  @override
  String get reasonOther => 'Other';

  @override
  String get support => 'Support & help';

  @override
  String get supportTitle => 'Support & complaints';

  @override
  String get supportEmptyTitle => 'No requests yet';

  @override
  String get supportEmptyHint =>
      'Send a question or complaint and it\'ll appear here';

  @override
  String get newRequest => 'New request';

  @override
  String get ticketSubject => 'Subject';

  @override
  String get ticketBody => 'Write your message';

  @override
  String get ticketSend => 'Send';

  @override
  String get teamReply => 'Team reply';

  @override
  String get ticketStatusOpen => 'Open';

  @override
  String get ticketStatusInProgress => 'In progress';

  @override
  String get ticketStatusResolved => 'Resolved';

  @override
  String get ticketStatusClosed => 'Closed';

  @override
  String get privacyPolicy => 'Privacy policy';

  @override
  String get termsOfUse => 'Terms of use';

  @override
  String get legalLoadError => 'Couldn\'t load the page';

  @override
  String get consentTitle => 'Updated terms';

  @override
  String get consentBody =>
      'We\'ve updated our terms and privacy policy. Please review and accept to continue.';

  @override
  String get consentAgree => 'I agree';

  @override
  String get consentReadTerms => 'Read the terms of use';

  @override
  String get consentReadPrivacy => 'Read the privacy policy';

  @override
  String get compareTitle => 'Compare';

  @override
  String compareBar(String count) {
    return 'Compare ($count)';
  }

  @override
  String get compareClear => 'Clear';

  @override
  String get compareEmpty => 'Add properties to compare';

  @override
  String get compareEmptyHint =>
      'Tap the compare icon on any property to add it here (up to 4).';

  @override
  String get compareFull => 'You can compare up to 4 properties';

  @override
  String get compareAdded => 'Added to compare';

  @override
  String get compareRemoved => 'Removed from compare';

  @override
  String get compareRowType => 'Type';

  @override
  String get compareRowPurpose => 'Purpose';

  @override
  String get compareRowPrice => 'Price';

  @override
  String get compareRowArea => 'Area';

  @override
  String get compareRowBeds => 'Bedrooms';

  @override
  String get compareRowBaths => 'Bathrooms';

  @override
  String get compareRowDistrict => 'District';

  @override
  String get compareRowAgency => 'Agency';

  @override
  String get compareRowVerified => 'Verified';

  @override
  String get priceDropped => 'Price dropped';

  @override
  String get similarTitle => 'Similar properties';

  @override
  String get recommendedTitle => 'Picked for you';

  @override
  String get editName => 'Name';

  @override
  String get editNameHint => 'Enter your name';

  @override
  String get nameUpdated => 'Name updated';

  @override
  String get changeNumber => 'Change phone number';

  @override
  String get changeNumberTitle => 'Change number';

  @override
  String get newNumberLabel => 'New number';

  @override
  String get sendCode => 'Send code';

  @override
  String enterCodeSentTo(String phone) {
    return 'Enter the code sent to $phone';
  }

  @override
  String get verifyAndChange => 'Confirm & change';

  @override
  String get numberChanged => 'Number changed successfully';

  @override
  String get numberTaken => 'That number is already used by another account';

  @override
  String get sameNumber => 'That\'s already your current number';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteAccountWarning =>
      'Deleting your account permanently removes your saved data (favourites, alerts, viewings). This can\'t be undone.';

  @override
  String get deleteAccountConfirm => 'Delete permanently';

  @override
  String get deleteAccountDone => 'Your account was deleted';

  @override
  String get save => 'Save';

  @override
  String get cancel => 'Cancel';

  @override
  String get actionFailed => 'Couldn\'t complete the action';

  @override
  String get paymentPlansTitle => 'Payment plans';

  @override
  String get buildingsTitle => 'Buildings & units';

  @override
  String get unitAvailable => 'Available';

  @override
  String get unitReserved => 'Reserved';

  @override
  String get unitSold => 'Sold';

  @override
  String downPaymentLabel(String pct) {
    return '$pct% down';
  }

  @override
  String get monthlyLabel => 'Monthly installment';

  @override
  String monthsLabel(String n) {
    return '$n months';
  }

  @override
  String floorLabel(String n) {
    return 'Floor $n';
  }

  @override
  String buildingUnitsLabel(String available, String total) {
    return '$available of $total available';
  }

  @override
  String developerByLabel(String name) {
    return 'Developer: $name';
  }

  @override
  String get inventoryEmpty => 'No units available yet';

  @override
  String get featuredBadge => 'Featured';

  @override
  String get contactUnavailable =>
      'Couldn\'t reach the agency right now. Try again.';

  @override
  String get notificationsSignInTitle => 'Sign in to see updates';

  @override
  String get notificationsSignInBody =>
      'Viewing updates, price drops on saved homes and support replies appear here.';

  @override
  String get verifiedLabel => 'Verified';

  @override
  String get tabOverview => 'Overview';

  @override
  String get tabAgency => 'Agency';

  @override
  String get agencyTitle => 'Listed by';

  @override
  String get reserved => 'Reserved';

  @override
  String priceDropPct(String pct) {
    return 'Price down $pct%';
  }

  @override
  String get statPhotos => 'Photos';

  @override
  String get fieldPrice => 'Price';

  @override
  String get fieldPreviousPrice => 'Previous price';

  @override
  String get fieldPriceDrop => 'Reduced by';

  @override
  String get fieldPurpose => 'Purpose';

  @override
  String get fieldDistrict => 'Area';

  @override
  String agencyListingsCount(String count) {
    return '$count listings';
  }

  @override
  String agencyLicense(String number) {
    return 'Licence $number';
  }

  @override
  String get agencyViewListings => 'View the agency\'s listings';

  @override
  String get locationApproxNote =>
      'Exact address is shared by the agency on contact.';

  @override
  String agencyListingsTitle(String count) {
    return 'Listings ($count)';
  }

  @override
  String get agencyNoListings => 'No listings right now';

  @override
  String get allListingsTitle => 'All listings';

  @override
  String get unitBillion => 'bn';

  @override
  String get unitMillion => 'M';

  @override
  String get unitThousand => 'K';

  @override
  String get viewingRescheduleNote => 'Agency\'s proposed time';

  @override
  String get viewingRejectReason => 'Reason';

  @override
  String get browseListings => 'Browse listings';
}
