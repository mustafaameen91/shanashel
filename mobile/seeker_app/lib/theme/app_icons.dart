import 'package:flutter/widgets.dart';
import 'package:material_symbols_icons/symbols.dart';

/// The single place the icon set is chosen. Screens reference semantic names
/// (AppIcons.search, AppIcons.verified, ...) and never import the icon pack
/// directly — so swapping packs later is a one-file change.
///
/// We use Material Symbols (Rounded), a variable icon font: the SAME glyph is
/// outline or filled via the Icon widget's `fill` axis (fill: 0 vs fill: 1).
/// So there is one constant per concept, not a regular/fill pair.
class AppIcons {
  AppIcons._();

  static const search = Symbols.search;
  static const favourite = Symbols.favorite;
  static const chat = Symbols.chat_bubble;
  static const user = Symbols.person;

  /// Verification (الطابو seal). Brass, verification only (hard rule #7).
  static const verified = Symbols.verified;

  static const location = Symbols.location_on;
  static const camera = Symbols.photo_camera;
  static const filter = Symbols.tune;
  static const agency = Symbols.apartment;
  static const home = Symbols.home;
  static const error = Symbols.error;
  static const bell = Symbols.notifications;
  static const time = Symbols.schedule;
  static const add = Symbols.add;
  static const delete = Symbols.delete;
  static const check = Symbols.check;
  static const project = Symbols.apartment;

  // Contact channels (BUILD-DOC 6.3)
  static const call = Symbols.call;
  static const whatsapp = Symbols.chat; // no brand glyph; tinted green
  static const message = Symbols.mail;

  // Account page
  static const language = Symbols.translate;
  static const country = Symbols.public;
  static const unit = Symbols.straighten;
  static const broker = Symbols.real_estate_agent;
  static const calculator = Symbols.calculate;
  static const savedAlerts = Symbols.notifications;
  static const developers = Symbols.domain;
  static const blogs = Symbols.article;
  static const about = Symbols.info;
  static const rate = Symbols.reviews;
  static const help = Symbols.help;
  static const privacy = Symbols.shield;
  static const terms = Symbols.description;
  static const compare = Symbols.balance;
  static const close = Symbols.close;
  static const priceDrop = Symbols.trending_down;
  static const chevron =
      Symbols.chevron_right; // auto-mirrors (points left in RTL)

  // Detail page
  static const share = Symbols.share;
  static const flag = Symbols.flag;
  static const map = Symbols.map;
  static const star = Symbols.star;
  static const calendar = Symbols.calendar_month;
  static const propertyType = Symbols.home_work;
  static const furnishing = Symbols.chair;
  static const priceTag = Symbols.sell;

  // Amenities
  static const amFurnished = Symbols.chair;
  static const amAc = Symbols.ac_unit;
  static const amCloset = Symbols.checkroom;
  static const amSecurity = Symbols.security;
  static const amGym = Symbols.fitness_center;
  static const amParking = Symbols.local_parking;
  static const amElevator = Symbols.elevator;
  static const amPool = Symbols.pool;
  static const amGarden = Symbols.yard;
  static const amBalcony = Symbols.balcony;
  static const open = Symbols.arrow_outward; // "open detail" affordance
  static const back =
      Symbols.arrow_back; // auto-mirrors to point right (to start) in RTL
  static const parking = Symbols.directions_car;

  // Listing specs
  static const bed = Symbols.bed;
  static const bath = Symbols.bathtub;
  static const area = Symbols.square_foot;

  // Property-type categories (BUILD-DOC 4.5)
  static const catAll = Symbols.grid_view;
  static const catApartment = Symbols.apartment;
  static const catHouse = Symbols.cottage;
  static const catVilla = Symbols.villa;
  static const catLand = Symbols.crop_landscape;
  static const catShop = Symbols.storefront;

  static const agencyStore = Symbols.storefront;
  static const viewing = Symbols.event_available;
  static const ticket = Symbols.support_agent;

  /// Amenity icon from the dashboard's Lucide name (Feature.icon); unknown
  /// names fall back to a neutral check.
  static IconData feature(String? lucide) => switch (lucide) {
    'Car' => Symbols.directions_car,
    'ArrowUpDown' => Symbols.elevator,
    'Zap' => Symbols.bolt,
    'Trees' => Symbols.park,
    'Waves' => Symbols.pool,
    'AirVent' => Symbols.ac_unit,
    'ShieldCheck' => Symbols.security,
    'CookingPot' => Symbols.skillet,
    'Wifi' => Symbols.wifi,
    'Sun' => Symbols.balcony,
    'Sofa' => Symbols.chair,
    'Dumbbell' => Symbols.fitness_center,
    _ => Symbols.check_circle,
  };
}
