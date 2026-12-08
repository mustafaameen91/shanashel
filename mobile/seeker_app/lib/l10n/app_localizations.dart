import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// No description provided for @alertsEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No alerts yet'**
  String get alertsEmptyTitle;

  /// No description provided for @alertsEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Get notified when a broker, developer, or project posts a new property.'**
  String get alertsEmptyBody;

  /// No description provided for @alertCreate.
  ///
  /// In en, this message translates to:
  /// **'Create alert'**
  String get alertCreate;

  /// No description provided for @alertNewTitle.
  ///
  /// In en, this message translates to:
  /// **'New alert'**
  String get alertNewTitle;

  /// No description provided for @alertTypeSectionLabel.
  ///
  /// In en, this message translates to:
  /// **'Notify me about'**
  String get alertTypeSectionLabel;

  /// No description provided for @alertTypeBroker.
  ///
  /// In en, this message translates to:
  /// **'Broker'**
  String get alertTypeBroker;

  /// No description provided for @alertTypeDeveloper.
  ///
  /// In en, this message translates to:
  /// **'Developer'**
  String get alertTypeDeveloper;

  /// No description provided for @alertTypeProject.
  ///
  /// In en, this message translates to:
  /// **'Project'**
  String get alertTypeProject;

  /// No description provided for @alertChooseTarget.
  ///
  /// In en, this message translates to:
  /// **'Choose one'**
  String get alertChooseTarget;

  /// No description provided for @alertFrequencySectionLabel.
  ///
  /// In en, this message translates to:
  /// **'How often'**
  String get alertFrequencySectionLabel;

  /// No description provided for @freqDaily.
  ///
  /// In en, this message translates to:
  /// **'Every day'**
  String get freqDaily;

  /// No description provided for @freqEveryThreeDays.
  ///
  /// In en, this message translates to:
  /// **'Every 3 days'**
  String get freqEveryThreeDays;

  /// No description provided for @freqWeekly.
  ///
  /// In en, this message translates to:
  /// **'Every week'**
  String get freqWeekly;

  /// No description provided for @alertSave.
  ///
  /// In en, this message translates to:
  /// **'Save alert'**
  String get alertSave;

  /// No description provided for @alertCreated.
  ///
  /// In en, this message translates to:
  /// **'Alert created'**
  String get alertCreated;

  /// No description provided for @alertRemoved.
  ///
  /// In en, this message translates to:
  /// **'Alert removed'**
  String get alertRemoved;

  /// No description provided for @alertNewProperties.
  ///
  /// In en, this message translates to:
  /// **'New properties'**
  String get alertNewProperties;

  /// No description provided for @navSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get navSearch;

  /// No description provided for @navSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get navSaved;

  /// No description provided for @navEnquiries.
  ///
  /// In en, this message translates to:
  /// **'Enquiries'**
  String get navEnquiries;

  /// No description provided for @navAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get navAccount;

  /// No description provided for @greetingWelcome.
  ///
  /// In en, this message translates to:
  /// **'Welcome'**
  String get greetingWelcome;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @notificationsEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No notifications'**
  String get notificationsEmptyTitle;

  /// No description provided for @notificationsEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'You\'re all caught up. New alerts will show up here.'**
  String get notificationsEmptyBody;

  /// No description provided for @markAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all read'**
  String get markAllRead;

  /// No description provided for @cityBaghdad.
  ///
  /// In en, this message translates to:
  /// **'Baghdad'**
  String get cityBaghdad;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search for a property, area, or agency'**
  String get searchHint;

  /// No description provided for @featuredTitle.
  ///
  /// In en, this message translates to:
  /// **'Top Properties'**
  String get featuredTitle;

  /// No description provided for @viewAll.
  ///
  /// In en, this message translates to:
  /// **'View all'**
  String get viewAll;

  /// No description provided for @resultsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} results'**
  String resultsCount(String count);

  /// No description provided for @noResultsTitle.
  ///
  /// In en, this message translates to:
  /// **'No results'**
  String get noResultsTitle;

  /// No description provided for @noResultsMsg.
  ///
  /// In en, this message translates to:
  /// **'Try another category or widen your search.'**
  String get noResultsMsg;

  /// No description provided for @showAllCategories.
  ///
  /// In en, this message translates to:
  /// **'Show all categories'**
  String get showAllCategories;

  /// No description provided for @loadErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load results'**
  String get loadErrorTitle;

  /// No description provided for @loadErrorMsg.
  ///
  /// In en, this message translates to:
  /// **'Check your connection and try again.'**
  String get loadErrorMsg;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @comingSoon.
  ///
  /// In en, this message translates to:
  /// **'This feature is coming soon'**
  String get comingSoon;

  /// No description provided for @categoryAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get categoryAll;

  /// No description provided for @categoryApartment.
  ///
  /// In en, this message translates to:
  /// **'Apartment'**
  String get categoryApartment;

  /// No description provided for @categoryHouse.
  ///
  /// In en, this message translates to:
  /// **'House'**
  String get categoryHouse;

  /// No description provided for @categoryVilla.
  ///
  /// In en, this message translates to:
  /// **'Villa'**
  String get categoryVilla;

  /// No description provided for @categoryLand.
  ///
  /// In en, this message translates to:
  /// **'Land'**
  String get categoryLand;

  /// No description provided for @categoryShop.
  ///
  /// In en, this message translates to:
  /// **'Shop'**
  String get categoryShop;

  /// No description provided for @forSale.
  ///
  /// In en, this message translates to:
  /// **'For sale'**
  String get forSale;

  /// No description provided for @forRent.
  ///
  /// In en, this message translates to:
  /// **'For rent'**
  String get forRent;

  /// No description provided for @filtersTitle.
  ///
  /// In en, this message translates to:
  /// **'Filters'**
  String get filtersTitle;

  /// No description provided for @filterPurpose.
  ///
  /// In en, this message translates to:
  /// **'Purpose'**
  String get filterPurpose;

  /// No description provided for @filterAny.
  ///
  /// In en, this message translates to:
  /// **'Any'**
  String get filterAny;

  /// No description provided for @filterPrice.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get filterPrice;

  /// No description provided for @filterPriceMin.
  ///
  /// In en, this message translates to:
  /// **'Min'**
  String get filterPriceMin;

  /// No description provided for @filterPriceMax.
  ///
  /// In en, this message translates to:
  /// **'Max'**
  String get filterPriceMax;

  /// No description provided for @filterBedrooms.
  ///
  /// In en, this message translates to:
  /// **'Bedrooms'**
  String get filterBedrooms;

  /// No description provided for @filterBathrooms.
  ///
  /// In en, this message translates to:
  /// **'Bathrooms'**
  String get filterBathrooms;

  /// No description provided for @filterLocation.
  ///
  /// In en, this message translates to:
  /// **'Location'**
  String get filterLocation;

  /// No description provided for @filterVerifiedOnly.
  ///
  /// In en, this message translates to:
  /// **'Verified listings only'**
  String get filterVerifiedOnly;

  /// No description provided for @filterSort.
  ///
  /// In en, this message translates to:
  /// **'Sort by'**
  String get filterSort;

  /// No description provided for @sortRelevance.
  ///
  /// In en, this message translates to:
  /// **'Relevance'**
  String get sortRelevance;

  /// No description provided for @sortNewest.
  ///
  /// In en, this message translates to:
  /// **'Newest'**
  String get sortNewest;

  /// No description provided for @sortPriceAsc.
  ///
  /// In en, this message translates to:
  /// **'Price: low to high'**
  String get sortPriceAsc;

  /// No description provided for @sortPriceDesc.
  ///
  /// In en, this message translates to:
  /// **'Price: high to low'**
  String get sortPriceDesc;

  /// No description provided for @filterReset.
  ///
  /// In en, this message translates to:
  /// **'Reset'**
  String get filterReset;

  /// No description provided for @filterShowResults.
  ///
  /// In en, this message translates to:
  /// **'Show results'**
  String get filterShowResults;

  /// No description provided for @bedroomsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} rooms'**
  String bedroomsCount(String count);

  /// No description provided for @bathroomsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} baths'**
  String bathroomsCount(String count);

  /// No description provided for @areaUnit.
  ///
  /// In en, this message translates to:
  /// **'m²'**
  String get areaUnit;

  /// No description provided for @areaUnitImperial.
  ///
  /// In en, this message translates to:
  /// **'ft²'**
  String get areaUnitImperial;

  /// No description provided for @call.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get call;

  /// No description provided for @whatsapp.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get whatsapp;

  /// No description provided for @channelCall.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get channelCall;

  /// No description provided for @channelWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get channelWhatsapp;

  /// No description provided for @channelMessage.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get channelMessage;

  /// No description provided for @enquiryLogged.
  ///
  /// In en, this message translates to:
  /// **'Your enquiry via {channel} was logged'**
  String enquiryLogged(String channel);

  /// No description provided for @freshToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get freshToday;

  /// No description provided for @freshDay.
  ///
  /// In en, this message translates to:
  /// **'1 day ago'**
  String get freshDay;

  /// No description provided for @freshTwoDays.
  ///
  /// In en, this message translates to:
  /// **'2 days ago'**
  String get freshTwoDays;

  /// No description provided for @freshDays.
  ///
  /// In en, this message translates to:
  /// **'{count} days ago'**
  String freshDays(String count);

  /// No description provided for @tabGallery.
  ///
  /// In en, this message translates to:
  /// **'Gallery'**
  String get tabGallery;

  /// No description provided for @tabDescription.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get tabDescription;

  /// No description provided for @tabAmenities.
  ///
  /// In en, this message translates to:
  /// **'Amenities'**
  String get tabAmenities;

  /// No description provided for @tabPrices.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get tabPrices;

  /// No description provided for @tabDetails.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get tabDetails;

  /// No description provided for @tabRegulatory.
  ///
  /// In en, this message translates to:
  /// **'Regulatory'**
  String get tabRegulatory;

  /// No description provided for @tabAgent.
  ///
  /// In en, this message translates to:
  /// **'Agent'**
  String get tabAgent;

  /// No description provided for @tabLocation.
  ///
  /// In en, this message translates to:
  /// **'Location'**
  String get tabLocation;

  /// No description provided for @available.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get available;

  /// No description provided for @statArea.
  ///
  /// In en, this message translates to:
  /// **'Area'**
  String get statArea;

  /// No description provided for @statRooms.
  ///
  /// In en, this message translates to:
  /// **'Rooms'**
  String get statRooms;

  /// No description provided for @statBaths.
  ///
  /// In en, this message translates to:
  /// **'Baths'**
  String get statBaths;

  /// No description provided for @statPerM2.
  ///
  /// In en, this message translates to:
  /// **'per m²'**
  String get statPerM2;

  /// No description provided for @statPerSqft.
  ///
  /// In en, this message translates to:
  /// **'per ft²'**
  String get statPerSqft;

  /// No description provided for @descriptionTitle.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get descriptionTitle;

  /// No description provided for @readMore.
  ///
  /// In en, this message translates to:
  /// **'Read more'**
  String get readMore;

  /// No description provided for @readLess.
  ///
  /// In en, this message translates to:
  /// **'Show less'**
  String get readLess;

  /// No description provided for @amenitiesTitle.
  ///
  /// In en, this message translates to:
  /// **'Amenities'**
  String get amenitiesTitle;

  /// No description provided for @showAllAmenities.
  ///
  /// In en, this message translates to:
  /// **'Show all amenities ({count})'**
  String showAllAmenities(String count);

  /// No description provided for @amFurnished.
  ///
  /// In en, this message translates to:
  /// **'Furnished'**
  String get amFurnished;

  /// No description provided for @amAc.
  ///
  /// In en, this message translates to:
  /// **'Central A/C'**
  String get amAc;

  /// No description provided for @amCloset.
  ///
  /// In en, this message translates to:
  /// **'Built-in wardrobes'**
  String get amCloset;

  /// No description provided for @amSecurity.
  ///
  /// In en, this message translates to:
  /// **'Security'**
  String get amSecurity;

  /// No description provided for @amGym.
  ///
  /// In en, this message translates to:
  /// **'Shared gym'**
  String get amGym;

  /// No description provided for @amParking.
  ///
  /// In en, this message translates to:
  /// **'Covered parking'**
  String get amParking;

  /// No description provided for @amElevator.
  ///
  /// In en, this message translates to:
  /// **'Elevator'**
  String get amElevator;

  /// No description provided for @amPool.
  ///
  /// In en, this message translates to:
  /// **'Shared pool'**
  String get amPool;

  /// No description provided for @amGarden.
  ///
  /// In en, this message translates to:
  /// **'Garden'**
  String get amGarden;

  /// No description provided for @pricesTitle.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get pricesTitle;

  /// No description provided for @pricesSoon.
  ///
  /// In en, this message translates to:
  /// **'Price and market trend analysis is coming soon'**
  String get pricesSoon;

  /// No description provided for @detailsTitle.
  ///
  /// In en, this message translates to:
  /// **'Property details'**
  String get detailsTitle;

  /// No description provided for @fieldType.
  ///
  /// In en, this message translates to:
  /// **'Property type'**
  String get fieldType;

  /// No description provided for @fieldBedrooms.
  ///
  /// In en, this message translates to:
  /// **'Bedrooms'**
  String get fieldBedrooms;

  /// No description provided for @fieldBathrooms.
  ///
  /// In en, this message translates to:
  /// **'Bathrooms'**
  String get fieldBathrooms;

  /// No description provided for @fieldPricePerM2.
  ///
  /// In en, this message translates to:
  /// **'Price per m²'**
  String get fieldPricePerM2;

  /// No description provided for @fieldPricePerSqft.
  ///
  /// In en, this message translates to:
  /// **'Price per ft²'**
  String get fieldPricePerSqft;

  /// No description provided for @fieldArea.
  ///
  /// In en, this message translates to:
  /// **'Property area'**
  String get fieldArea;

  /// No description provided for @fieldFurnishing.
  ///
  /// In en, this message translates to:
  /// **'Furnishing'**
  String get fieldFurnishing;

  /// No description provided for @fieldAvailableFrom.
  ///
  /// In en, this message translates to:
  /// **'Available from'**
  String get fieldAvailableFrom;

  /// No description provided for @furnished.
  ///
  /// In en, this message translates to:
  /// **'Furnished'**
  String get furnished;

  /// No description provided for @now.
  ///
  /// In en, this message translates to:
  /// **'Now'**
  String get now;

  /// No description provided for @regulatoryTitle.
  ///
  /// In en, this message translates to:
  /// **'Regulatory information'**
  String get regulatoryTitle;

  /// No description provided for @fieldReference.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get fieldReference;

  /// No description provided for @fieldPublished.
  ///
  /// In en, this message translates to:
  /// **'Published'**
  String get fieldPublished;

  /// No description provided for @fieldPermit.
  ///
  /// In en, this message translates to:
  /// **'Permit (verified)'**
  String get fieldPermit;

  /// No description provided for @fieldAgentLicense.
  ///
  /// In en, this message translates to:
  /// **'Agent license'**
  String get fieldAgentLicense;

  /// No description provided for @agentTitle.
  ///
  /// In en, this message translates to:
  /// **'Presented by'**
  String get agentTitle;

  /// No description provided for @reviewsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} reviews'**
  String reviewsCount(String count);

  /// No description provided for @agentDeals.
  ///
  /// In en, this message translates to:
  /// **'Deals'**
  String get agentDeals;

  /// No description provided for @agentLanguages.
  ///
  /// In en, this message translates to:
  /// **'Languages'**
  String get agentLanguages;

  /// No description provided for @agentResponse.
  ///
  /// In en, this message translates to:
  /// **'Responds within 5 minutes'**
  String get agentResponse;

  /// No description provided for @agentLanguagesValue.
  ///
  /// In en, this message translates to:
  /// **'Arabic, English'**
  String get agentLanguagesValue;

  /// No description provided for @viewOnMap.
  ///
  /// In en, this message translates to:
  /// **'View on map'**
  String get viewOnMap;

  /// No description provided for @propertyNotFound.
  ///
  /// In en, this message translates to:
  /// **'Property not found'**
  String get propertyNotFound;

  /// No description provided for @savedTitle.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get savedTitle;

  /// No description provided for @savedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} saved properties'**
  String savedCount(String count);

  /// No description provided for @savedEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No saved properties'**
  String get savedEmptyTitle;

  /// No description provided for @savedEmptyMsg.
  ///
  /// In en, this message translates to:
  /// **'Tap the heart on any property to save it here for later.'**
  String get savedEmptyMsg;

  /// No description provided for @enquiriesTitle.
  ///
  /// In en, this message translates to:
  /// **'Enquiries'**
  String get enquiriesTitle;

  /// No description provided for @enquiriesEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No enquiries yet'**
  String get enquiriesEmptyTitle;

  /// No description provided for @enquiriesEmptyMsg.
  ///
  /// In en, this message translates to:
  /// **'When you contact an agency, your enquiries appear here.'**
  String get enquiriesEmptyMsg;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get accountTitle;

  /// No description provided for @signInSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Save your searches and favourites, and more.'**
  String get signInSubtitle;

  /// No description provided for @createAccountLogin.
  ///
  /// In en, this message translates to:
  /// **'Create account / Sign in'**
  String get createAccountLogin;

  /// No description provided for @authLogin.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get authLogin;

  /// No description provided for @authRegister.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get authRegister;

  /// No description provided for @authWelcome.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Shnasheel'**
  String get authWelcome;

  /// No description provided for @authNameLabel.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get authNameLabel;

  /// No description provided for @authNameHint.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get authNameHint;

  /// No description provided for @authPhoneLabel.
  ///
  /// In en, this message translates to:
  /// **'Phone number'**
  String get authPhoneLabel;

  /// No description provided for @authContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get authContinue;

  /// No description provided for @authTerms.
  ///
  /// In en, this message translates to:
  /// **'By continuing you agree to our Terms and Privacy Policy.'**
  String get authTerms;

  /// No description provided for @authComingSoon.
  ///
  /// In en, this message translates to:
  /// **'We\'ll send a verification code once accounts go live.'**
  String get authComingSoon;

  /// No description provided for @authInvalidPhone.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid phone number'**
  String get authInvalidPhone;

  /// No description provided for @authNetworkError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t connect. Please try again.'**
  String get authNetworkError;

  /// No description provided for @otpTitle.
  ///
  /// In en, this message translates to:
  /// **'Verify your number'**
  String get otpTitle;

  /// No description provided for @otpSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code sent to {phone}'**
  String otpSubtitle(String phone);

  /// No description provided for @otpVerify.
  ///
  /// In en, this message translates to:
  /// **'Verify'**
  String get otpVerify;

  /// No description provided for @otpResend.
  ///
  /// In en, this message translates to:
  /// **'Resend code'**
  String get otpResend;

  /// No description provided for @otpDevHint.
  ///
  /// In en, this message translates to:
  /// **'Dev code: {code}'**
  String otpDevHint(String code);

  /// No description provided for @otpInvalid.
  ///
  /// In en, this message translates to:
  /// **'Incorrect or expired code'**
  String get otpInvalid;

  /// No description provided for @signedIn.
  ///
  /// In en, this message translates to:
  /// **'Signed in'**
  String get signedIn;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @prefLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get prefLanguage;

  /// No description provided for @prefCountry.
  ///
  /// In en, this message translates to:
  /// **'Country'**
  String get prefCountry;

  /// No description provided for @prefUnit.
  ///
  /// In en, this message translates to:
  /// **'Measurement unit'**
  String get prefUnit;

  /// No description provided for @prefNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get prefNotifications;

  /// No description provided for @toolFindBroker.
  ///
  /// In en, this message translates to:
  /// **'Find a broker'**
  String get toolFindBroker;

  /// No description provided for @toolCalculator.
  ///
  /// In en, this message translates to:
  /// **'Rent vs buy calculator'**
  String get toolCalculator;

  /// No description provided for @toolSavedAlerts.
  ///
  /// In en, this message translates to:
  /// **'Saved search alerts'**
  String get toolSavedAlerts;

  /// No description provided for @toolFindDevelopers.
  ///
  /// In en, this message translates to:
  /// **'Find developers'**
  String get toolFindDevelopers;

  /// No description provided for @toolBlogs.
  ///
  /// In en, this message translates to:
  /// **'Blogs'**
  String get toolBlogs;

  /// No description provided for @aboutUs.
  ///
  /// In en, this message translates to:
  /// **'About us'**
  String get aboutUs;

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'Shnasheel'**
  String get appName;

  /// No description provided for @appTagline.
  ///
  /// In en, this message translates to:
  /// **'Iraq\'s real estate marketplace'**
  String get appTagline;

  /// No description provided for @aboutSectionTitle.
  ///
  /// In en, this message translates to:
  /// **'About the app'**
  String get aboutSectionTitle;

  /// No description provided for @aboutBody.
  ///
  /// In en, this message translates to:
  /// **'Shnasheel brings Iraq\'s property market into one place — browse verified homes for sale and rent, explore new developments, and reach trusted brokers and developers across Baghdad and beyond. Built Arabic-first, for the way Iraq looks for a home.\n\nThe name honours the shanashil: the carved wooden bay windows that crown Baghdad\'s old houses — a symbol of home, craft, and belonging.'**
  String get aboutBody;

  /// No description provided for @versionLabel.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get versionLabel;

  /// No description provided for @aboutMadeIn.
  ///
  /// In en, this message translates to:
  /// **'Made in Baghdad'**
  String get aboutMadeIn;

  /// No description provided for @aboutRights.
  ///
  /// In en, this message translates to:
  /// **'© 2026 Shnasheel. All rights reserved.'**
  String get aboutRights;

  /// No description provided for @rateUs.
  ///
  /// In en, this message translates to:
  /// **'Rate us'**
  String get rateUs;

  /// No description provided for @needHelp.
  ///
  /// In en, this message translates to:
  /// **'Need help?'**
  String get needHelp;

  /// No description provided for @helpWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Chat on WhatsApp'**
  String get helpWhatsapp;

  /// No description provided for @helpCall.
  ///
  /// In en, this message translates to:
  /// **'Call us'**
  String get helpCall;

  /// No description provided for @helpLaunchError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open the app'**
  String get helpLaunchError;

  /// No description provided for @contactWhatsappGreeting.
  ///
  /// In en, this message translates to:
  /// **'Hello, I\'m interested in a property on Shnasheel.'**
  String get contactWhatsappGreeting;

  /// No description provided for @valueArabic.
  ///
  /// In en, this message translates to:
  /// **'العربية'**
  String get valueArabic;

  /// No description provided for @valueEnglish.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get valueEnglish;

  /// No description provided for @valueIraq.
  ///
  /// In en, this message translates to:
  /// **'Iraq'**
  String get valueIraq;

  /// No description provided for @valueMetric.
  ///
  /// In en, this message translates to:
  /// **'Metric (m²)'**
  String get valueMetric;

  /// No description provided for @valueImperial.
  ///
  /// In en, this message translates to:
  /// **'Imperial (ft²)'**
  String get valueImperial;

  /// No description provided for @chooseUnit.
  ///
  /// In en, this message translates to:
  /// **'Choose measurement unit'**
  String get chooseUnit;

  /// No description provided for @chooseLanguage.
  ///
  /// In en, this message translates to:
  /// **'Choose language'**
  String get chooseLanguage;

  /// No description provided for @currencyIqd.
  ///
  /// In en, this message translates to:
  /// **'IQD'**
  String get currencyIqd;

  /// No description provided for @currencyUsd.
  ///
  /// In en, this message translates to:
  /// **'\$'**
  String get currencyUsd;

  /// No description provided for @brokerSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search for a broker or agency'**
  String get brokerSearchHint;

  /// No description provided for @brokersNoResults.
  ///
  /// In en, this message translates to:
  /// **'No brokers found'**
  String get brokersNoResults;

  /// No description provided for @superAgent.
  ///
  /// In en, this message translates to:
  /// **'SuperAgent'**
  String get superAgent;

  /// No description provided for @brokerListingsLabel.
  ///
  /// In en, this message translates to:
  /// **'Listings'**
  String get brokerListingsLabel;

  /// No description provided for @brokerProfileTitle.
  ///
  /// In en, this message translates to:
  /// **'Broker'**
  String get brokerProfileTitle;

  /// No description provided for @brokerPropertiesTitle.
  ///
  /// In en, this message translates to:
  /// **'Broker\'s properties'**
  String get brokerPropertiesTitle;

  /// No description provided for @brokerReviewsLabel.
  ///
  /// In en, this message translates to:
  /// **'Reviews'**
  String get brokerReviewsLabel;

  /// No description provided for @brokerPropertiesCount.
  ///
  /// In en, this message translates to:
  /// **'{count} properties'**
  String brokerPropertiesCount(String count);

  /// No description provided for @developerSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search for a developer'**
  String get developerSearchHint;

  /// No description provided for @developersNoResults.
  ///
  /// In en, this message translates to:
  /// **'No developers found'**
  String get developersNoResults;

  /// No description provided for @developerProfileTitle.
  ///
  /// In en, this message translates to:
  /// **'Developer'**
  String get developerProfileTitle;

  /// No description provided for @developerProjectsLabel.
  ///
  /// In en, this message translates to:
  /// **'Projects'**
  String get developerProjectsLabel;

  /// No description provided for @developerUnitsLabel.
  ///
  /// In en, this message translates to:
  /// **'Units'**
  String get developerUnitsLabel;

  /// No description provided for @developerVerified.
  ///
  /// In en, this message translates to:
  /// **'Verified developer'**
  String get developerVerified;

  /// No description provided for @developerEstablished.
  ///
  /// In en, this message translates to:
  /// **'Established {year}'**
  String developerEstablished(String year);

  /// No description provided for @developerPropertiesTitle.
  ///
  /// In en, this message translates to:
  /// **'Available properties'**
  String get developerPropertiesTitle;

  /// No description provided for @developerPropertiesCount.
  ///
  /// In en, this message translates to:
  /// **'{count} properties'**
  String developerPropertiesCount(String count);

  /// No description provided for @developerProjectsTitle.
  ///
  /// In en, this message translates to:
  /// **'Projects'**
  String get developerProjectsTitle;

  /// No description provided for @projectUnitsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} units'**
  String projectUnitsCount(String count);

  /// No description provided for @projectStatusReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get projectStatusReady;

  /// No description provided for @projectStatusOffPlan.
  ///
  /// In en, this message translates to:
  /// **'Off-plan'**
  String get projectStatusOffPlan;

  /// No description provided for @requestViewing.
  ///
  /// In en, this message translates to:
  /// **'Request a viewing'**
  String get requestViewing;

  /// No description provided for @myViewings.
  ///
  /// In en, this message translates to:
  /// **'My viewings'**
  String get myViewings;

  /// No description provided for @viewingBookTitle.
  ///
  /// In en, this message translates to:
  /// **'Request a viewing'**
  String get viewingBookTitle;

  /// No description provided for @viewingWhen.
  ///
  /// In en, this message translates to:
  /// **'Choose a time'**
  String get viewingWhen;

  /// No description provided for @viewingNoteHint.
  ///
  /// In en, this message translates to:
  /// **'Note to the agency (optional)'**
  String get viewingNoteHint;

  /// No description provided for @viewingSubmit.
  ///
  /// In en, this message translates to:
  /// **'Send request'**
  String get viewingSubmit;

  /// No description provided for @viewingSentMsg.
  ///
  /// In en, this message translates to:
  /// **'Viewing request sent'**
  String get viewingSentMsg;

  /// No description provided for @viewingSignInNeeded.
  ///
  /// In en, this message translates to:
  /// **'Sign in to request a viewing'**
  String get viewingSignInNeeded;

  /// No description provided for @viewingEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No viewings yet'**
  String get viewingEmptyTitle;

  /// No description provided for @viewingEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Request a viewing on any property and it\'ll appear here'**
  String get viewingEmptyHint;

  /// No description provided for @viewingCancelAction.
  ///
  /// In en, this message translates to:
  /// **'Cancel request'**
  String get viewingCancelAction;

  /// No description provided for @viewingLoadError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load viewings'**
  String get viewingLoadError;

  /// No description provided for @viewingAgencyNoteLabel.
  ///
  /// In en, this message translates to:
  /// **'Agency note'**
  String get viewingAgencyNoteLabel;

  /// No description provided for @viewingStatusRequested.
  ///
  /// In en, this message translates to:
  /// **'Awaiting confirmation'**
  String get viewingStatusRequested;

  /// No description provided for @viewingStatusConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Confirmed'**
  String get viewingStatusConfirmed;

  /// No description provided for @viewingStatusRescheduled.
  ///
  /// In en, this message translates to:
  /// **'Rescheduled'**
  String get viewingStatusRescheduled;

  /// No description provided for @viewingStatusCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get viewingStatusCompleted;

  /// No description provided for @viewingStatusNoShow.
  ///
  /// In en, this message translates to:
  /// **'Missed'**
  String get viewingStatusNoShow;

  /// No description provided for @viewingStatusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get viewingStatusCancelled;

  /// No description provided for @viewingStatusRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get viewingStatusRejected;

  /// No description provided for @reportListing.
  ///
  /// In en, this message translates to:
  /// **'Report this listing'**
  String get reportListing;

  /// No description provided for @reportTitle.
  ///
  /// In en, this message translates to:
  /// **'Report a listing'**
  String get reportTitle;

  /// No description provided for @reportReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get reportReason;

  /// No description provided for @reportNoteHint.
  ///
  /// In en, this message translates to:
  /// **'More details (optional)'**
  String get reportNoteHint;

  /// No description provided for @reportSend.
  ///
  /// In en, this message translates to:
  /// **'Send report'**
  String get reportSend;

  /// No description provided for @reportSent.
  ///
  /// In en, this message translates to:
  /// **'Report sent — thank you'**
  String get reportSent;

  /// No description provided for @reasonDuplicate.
  ///
  /// In en, this message translates to:
  /// **'Duplicate listing'**
  String get reasonDuplicate;

  /// No description provided for @reasonUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Property unavailable'**
  String get reasonUnavailable;

  /// No description provided for @reasonMisleading.
  ///
  /// In en, this message translates to:
  /// **'Misleading information'**
  String get reasonMisleading;

  /// No description provided for @reasonMedia.
  ///
  /// In en, this message translates to:
  /// **'Incorrect photos'**
  String get reasonMedia;

  /// No description provided for @reasonOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get reasonOther;

  /// No description provided for @support.
  ///
  /// In en, this message translates to:
  /// **'Support & help'**
  String get support;

  /// No description provided for @supportTitle.
  ///
  /// In en, this message translates to:
  /// **'Support & complaints'**
  String get supportTitle;

  /// No description provided for @supportEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No requests yet'**
  String get supportEmptyTitle;

  /// No description provided for @supportEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Send a question or complaint and it\'ll appear here'**
  String get supportEmptyHint;

  /// No description provided for @newRequest.
  ///
  /// In en, this message translates to:
  /// **'New request'**
  String get newRequest;

  /// No description provided for @ticketSubject.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get ticketSubject;

  /// No description provided for @ticketBody.
  ///
  /// In en, this message translates to:
  /// **'Write your message'**
  String get ticketBody;

  /// No description provided for @ticketSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get ticketSend;

  /// No description provided for @teamReply.
  ///
  /// In en, this message translates to:
  /// **'Team reply'**
  String get teamReply;

  /// No description provided for @ticketStatusOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get ticketStatusOpen;

  /// No description provided for @ticketStatusInProgress.
  ///
  /// In en, this message translates to:
  /// **'In progress'**
  String get ticketStatusInProgress;

  /// No description provided for @ticketStatusResolved.
  ///
  /// In en, this message translates to:
  /// **'Resolved'**
  String get ticketStatusResolved;

  /// No description provided for @ticketStatusClosed.
  ///
  /// In en, this message translates to:
  /// **'Closed'**
  String get ticketStatusClosed;

  /// No description provided for @privacyPolicy.
  ///
  /// In en, this message translates to:
  /// **'Privacy policy'**
  String get privacyPolicy;

  /// No description provided for @termsOfUse.
  ///
  /// In en, this message translates to:
  /// **'Terms of use'**
  String get termsOfUse;

  /// No description provided for @legalLoadError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load the page'**
  String get legalLoadError;

  /// No description provided for @consentTitle.
  ///
  /// In en, this message translates to:
  /// **'Updated terms'**
  String get consentTitle;

  /// No description provided for @consentBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ve updated our terms and privacy policy. Please review and accept to continue.'**
  String get consentBody;

  /// No description provided for @consentAgree.
  ///
  /// In en, this message translates to:
  /// **'I agree'**
  String get consentAgree;

  /// No description provided for @consentReadTerms.
  ///
  /// In en, this message translates to:
  /// **'Read the terms of use'**
  String get consentReadTerms;

  /// No description provided for @consentReadPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Read the privacy policy'**
  String get consentReadPrivacy;

  /// No description provided for @compareTitle.
  ///
  /// In en, this message translates to:
  /// **'Compare'**
  String get compareTitle;

  /// No description provided for @compareBar.
  ///
  /// In en, this message translates to:
  /// **'Compare ({count})'**
  String compareBar(String count);

  /// No description provided for @compareClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get compareClear;

  /// No description provided for @compareEmpty.
  ///
  /// In en, this message translates to:
  /// **'Add properties to compare'**
  String get compareEmpty;

  /// No description provided for @compareEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Tap the compare icon on any property to add it here (up to 4).'**
  String get compareEmptyHint;

  /// No description provided for @compareFull.
  ///
  /// In en, this message translates to:
  /// **'You can compare up to 4 properties'**
  String get compareFull;

  /// No description provided for @compareAdded.
  ///
  /// In en, this message translates to:
  /// **'Added to compare'**
  String get compareAdded;

  /// No description provided for @compareRemoved.
  ///
  /// In en, this message translates to:
  /// **'Removed from compare'**
  String get compareRemoved;

  /// No description provided for @compareRowType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get compareRowType;

  /// No description provided for @compareRowPurpose.
  ///
  /// In en, this message translates to:
  /// **'Purpose'**
  String get compareRowPurpose;

  /// No description provided for @compareRowPrice.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get compareRowPrice;

  /// No description provided for @compareRowArea.
  ///
  /// In en, this message translates to:
  /// **'Area'**
  String get compareRowArea;

  /// No description provided for @compareRowBeds.
  ///
  /// In en, this message translates to:
  /// **'Bedrooms'**
  String get compareRowBeds;

  /// No description provided for @compareRowBaths.
  ///
  /// In en, this message translates to:
  /// **'Bathrooms'**
  String get compareRowBaths;

  /// No description provided for @compareRowDistrict.
  ///
  /// In en, this message translates to:
  /// **'District'**
  String get compareRowDistrict;

  /// No description provided for @compareRowAgency.
  ///
  /// In en, this message translates to:
  /// **'Agency'**
  String get compareRowAgency;

  /// No description provided for @compareRowVerified.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get compareRowVerified;

  /// No description provided for @priceDropped.
  ///
  /// In en, this message translates to:
  /// **'Price dropped'**
  String get priceDropped;

  /// No description provided for @similarTitle.
  ///
  /// In en, this message translates to:
  /// **'Similar properties'**
  String get similarTitle;

  /// No description provided for @recommendedTitle.
  ///
  /// In en, this message translates to:
  /// **'Picked for you'**
  String get recommendedTitle;

  /// No description provided for @editName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get editName;

  /// No description provided for @editNameHint.
  ///
  /// In en, this message translates to:
  /// **'Enter your name'**
  String get editNameHint;

  /// No description provided for @nameUpdated.
  ///
  /// In en, this message translates to:
  /// **'Name updated'**
  String get nameUpdated;

  /// No description provided for @changeNumber.
  ///
  /// In en, this message translates to:
  /// **'Change phone number'**
  String get changeNumber;

  /// No description provided for @changeNumberTitle.
  ///
  /// In en, this message translates to:
  /// **'Change number'**
  String get changeNumberTitle;

  /// No description provided for @newNumberLabel.
  ///
  /// In en, this message translates to:
  /// **'New number'**
  String get newNumberLabel;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get sendCode;

  /// No description provided for @enterCodeSentTo.
  ///
  /// In en, this message translates to:
  /// **'Enter the code sent to {phone}'**
  String enterCodeSentTo(String phone);

  /// No description provided for @verifyAndChange.
  ///
  /// In en, this message translates to:
  /// **'Confirm & change'**
  String get verifyAndChange;

  /// No description provided for @numberChanged.
  ///
  /// In en, this message translates to:
  /// **'Number changed successfully'**
  String get numberChanged;

  /// No description provided for @numberTaken.
  ///
  /// In en, this message translates to:
  /// **'That number is already used by another account'**
  String get numberTaken;

  /// No description provided for @sameNumber.
  ///
  /// In en, this message translates to:
  /// **'That\'s already your current number'**
  String get sameNumber;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccount;

  /// No description provided for @deleteAccountWarning.
  ///
  /// In en, this message translates to:
  /// **'Deleting your account permanently removes your saved data (favourites, alerts, viewings). This can\'t be undone.'**
  String get deleteAccountWarning;

  /// No description provided for @deleteAccountConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete permanently'**
  String get deleteAccountConfirm;

  /// No description provided for @deleteAccountDone.
  ///
  /// In en, this message translates to:
  /// **'Your account was deleted'**
  String get deleteAccountDone;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @actionFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t complete the action'**
  String get actionFailed;

  /// No description provided for @paymentPlansTitle.
  ///
  /// In en, this message translates to:
  /// **'Payment plans'**
  String get paymentPlansTitle;

  /// No description provided for @buildingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Buildings & units'**
  String get buildingsTitle;

  /// No description provided for @unitAvailable.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get unitAvailable;

  /// No description provided for @unitReserved.
  ///
  /// In en, this message translates to:
  /// **'Reserved'**
  String get unitReserved;

  /// No description provided for @unitSold.
  ///
  /// In en, this message translates to:
  /// **'Sold'**
  String get unitSold;

  /// No description provided for @downPaymentLabel.
  ///
  /// In en, this message translates to:
  /// **'{pct}% down'**
  String downPaymentLabel(String pct);

  /// No description provided for @monthlyLabel.
  ///
  /// In en, this message translates to:
  /// **'Monthly installment'**
  String get monthlyLabel;

  /// No description provided for @monthsLabel.
  ///
  /// In en, this message translates to:
  /// **'{n} months'**
  String monthsLabel(String n);

  /// No description provided for @floorLabel.
  ///
  /// In en, this message translates to:
  /// **'Floor {n}'**
  String floorLabel(String n);

  /// No description provided for @buildingUnitsLabel.
  ///
  /// In en, this message translates to:
  /// **'{available} of {total} available'**
  String buildingUnitsLabel(String available, String total);

  /// No description provided for @developerByLabel.
  ///
  /// In en, this message translates to:
  /// **'Developer: {name}'**
  String developerByLabel(String name);

  /// No description provided for @inventoryEmpty.
  ///
  /// In en, this message translates to:
  /// **'No units available yet'**
  String get inventoryEmpty;

  /// No description provided for @featuredBadge.
  ///
  /// In en, this message translates to:
  /// **'Featured'**
  String get featuredBadge;

  /// No description provided for @contactUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t reach the agency right now. Try again.'**
  String get contactUnavailable;

  /// No description provided for @notificationsSignInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to see updates'**
  String get notificationsSignInTitle;

  /// No description provided for @notificationsSignInBody.
  ///
  /// In en, this message translates to:
  /// **'Viewing updates, price drops on saved homes and support replies appear here.'**
  String get notificationsSignInBody;

  /// No description provided for @verifiedLabel.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get verifiedLabel;

  /// No description provided for @tabOverview.
  ///
  /// In en, this message translates to:
  /// **'Overview'**
  String get tabOverview;

  /// No description provided for @tabAgency.
  ///
  /// In en, this message translates to:
  /// **'Agency'**
  String get tabAgency;

  /// No description provided for @agencyTitle.
  ///
  /// In en, this message translates to:
  /// **'Listed by'**
  String get agencyTitle;

  /// No description provided for @reserved.
  ///
  /// In en, this message translates to:
  /// **'Reserved'**
  String get reserved;

  /// No description provided for @priceDropPct.
  ///
  /// In en, this message translates to:
  /// **'Price down {pct}%'**
  String priceDropPct(String pct);

  /// No description provided for @statPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get statPhotos;

  /// No description provided for @fieldPrice.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get fieldPrice;

  /// No description provided for @fieldPreviousPrice.
  ///
  /// In en, this message translates to:
  /// **'Previous price'**
  String get fieldPreviousPrice;

  /// No description provided for @fieldPriceDrop.
  ///
  /// In en, this message translates to:
  /// **'Reduced by'**
  String get fieldPriceDrop;

  /// No description provided for @fieldPurpose.
  ///
  /// In en, this message translates to:
  /// **'Purpose'**
  String get fieldPurpose;

  /// No description provided for @fieldDistrict.
  ///
  /// In en, this message translates to:
  /// **'Area'**
  String get fieldDistrict;

  /// No description provided for @agencyListingsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} listings'**
  String agencyListingsCount(String count);

  /// No description provided for @agencyLicense.
  ///
  /// In en, this message translates to:
  /// **'Licence {number}'**
  String agencyLicense(String number);

  /// No description provided for @agencyViewListings.
  ///
  /// In en, this message translates to:
  /// **'View the agency\'s listings'**
  String get agencyViewListings;

  /// No description provided for @locationApproxNote.
  ///
  /// In en, this message translates to:
  /// **'Exact address is shared by the agency on contact.'**
  String get locationApproxNote;

  /// No description provided for @agencyListingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Listings ({count})'**
  String agencyListingsTitle(String count);

  /// No description provided for @agencyNoListings.
  ///
  /// In en, this message translates to:
  /// **'No listings right now'**
  String get agencyNoListings;

  /// No description provided for @allListingsTitle.
  ///
  /// In en, this message translates to:
  /// **'All listings'**
  String get allListingsTitle;

  /// No description provided for @unitBillion.
  ///
  /// In en, this message translates to:
  /// **'bn'**
  String get unitBillion;

  /// No description provided for @unitMillion.
  ///
  /// In en, this message translates to:
  /// **'M'**
  String get unitMillion;

  /// No description provided for @unitThousand.
  ///
  /// In en, this message translates to:
  /// **'K'**
  String get unitThousand;

  /// No description provided for @viewingRescheduleNote.
  ///
  /// In en, this message translates to:
  /// **'Agency\'s proposed time'**
  String get viewingRescheduleNote;

  /// No description provided for @viewingRejectReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get viewingRejectReason;

  /// No description provided for @browseListings.
  ///
  /// In en, this message translates to:
  /// **'Browse listings'**
  String get browseListings;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
