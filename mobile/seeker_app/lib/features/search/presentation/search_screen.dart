import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../features/listing_detail/presentation/listing_detail_screen.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../shared/widgets/section_header.dart';
import '../../../shared/widgets/skeleton.dart';
import '../../../theme/app_gradients.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../compare/compare_bar.dart';
import '../../compare/compare_controller.dart';
import '../../consent/consent_gate.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../home/banner_carousel.dart';
import '../../notifications/controller/notifications_controller.dart';
import '../../notifications/presentation/notifications_screen.dart';
import '../../recommendations/listing_rail.dart';
import '../../recommendations/recommendations.dart';
import '../../saved/controller/favourites_controller.dart';
import '../controller/filters_controller.dart';
import '../controller/search_controller.dart';
import 'filters_screen.dart';
import 'widgets/category_selector.dart';
import 'widgets/greeting_bar.dart';

/// Search is home (BUILD-DOC section 6): greeting, search entry, category
/// filter, and featured listings. Styled after the approved home design.
class SearchScreen extends ConsumerWidget {
  const SearchScreen({super.key});

  static const String path = '/search';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final listingsAsync = ref.watch(searchControllerProvider);
    final controller = ref.read(searchControllerProvider.notifier);
    final favouriteIds = ref.watch(favouritesProvider);
    final comparingIds = ref.watch(compareProvider).map((e) => e.id).toSet();
    final unread = ref.watch(unreadNotificationsProvider);
    final filterCount = ref.watch(searchFiltersProvider).activeCount;

    return Scaffold(
      body: SafeArea(
        bottom: false, // let the feed bleed to the bottom edge behind the nav
        child: Stack(
          children: [
            Column(
              children: [
                const ConsentGate(),
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    Tokens.sLg,
                    Tokens.sSm,
                    Tokens.sLg,
                    Tokens.sMd,
                  ),
                  child: GreetingBar(
                    unreadCount: unread,
                    onNotifications: () =>
                        context.push(NotificationsScreen.path),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
                  child: _SearchRow(
                    onSearch: controller.setKeyword,
                    onFilter: () => context.push(FiltersScreen.path),
                    filterCount: filterCount,
                  ),
                ),
                const SizedBox(height: Tokens.sMd),
                CategorySelector(
                  selectedType: controller.selectedCategory,
                  onSelected: controller.setCategory,
                ),
                const BannerCarousel(),
                const SizedBox(height: Tokens.sSm),
                Expanded(
                  child: listingsAsync.when(
                    data: (listings) => _ResultsList(
                      listings: listings,
                      favouriteIds: favouriteIds,
                      comparingIds: comparingIds,
                      onRefresh: controller.refresh,
                      onResetCategory: () => controller.setCategory(null),
                      onOpen: (listing) => context.push(
                        '${ListingDetailScreen.path}/${listing.id}',
                        extra: listing,
                      ),
                      onToggleFavourite: (id) =>
                          ref.read(favouritesProvider.notifier).toggle(id),
                      onToggleCompare: (listing) =>
                          _toggleCompare(context, ref, listing),
                      onContact: (id, channel) =>
                          _contact(context, ref, id, channel),
                    ),
                    loading: () => const _LoadingList(),
                    error: (e, _) => EmptyState(
                      icon: AppIcons.error,
                      title: context.l10n.loadErrorTitle,
                      message: context.l10n.loadErrorMsg,
                      actionLabel: context.l10n.retry,
                      onAction: controller.refresh,
                    ),
                  ),
                ),
              ],
            ),
            const PositionedDirectional(
              start: 0,
              end: 0,
              bottom: 86, // float just above the floating bottom nav
              child: CompareBar(),
            ),
          ],
        ),
      ),
    );
  }

  void _toggleCompare(BuildContext context, WidgetRef ref, Listing listing) {
    final ok = ref.read(compareProvider.notifier).toggle(listing);
    if (!ok) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(context.l10n.compareFull)));
    }
  }

  // Records the lead, then dials the number the API returns for this listing.
  void _contact(
    BuildContext context,
    WidgetRef ref,
    String id,
    EnquiryChannel channel,
  ) => contactListing(context, ref, id, channel);
}

class _SearchRow extends StatelessWidget {
  const _SearchRow({
    required this.onSearch,
    required this.onFilter,
    this.filterCount = 0,
  });

  final ValueChanged<String> onSearch;
  final VoidCallback onFilter;
  final int filterCount;

  static const double _height = 48;

  @override
  Widget build(BuildContext context) {
    // Glass pill; the petrol filter circle lives INSIDE it on the end.
    return GlassSurface(
      borderRadius: Tokens.radiusFull,
      child: SizedBox(
        height: _height,
        child: Row(
          children: [
            const SizedBox(width: Tokens.sLg),
            const Icon(AppIcons.search, size: 20, color: Tokens.slate),
            const SizedBox(width: Tokens.sSm),
            Expanded(
              child: TextField(
                textInputAction: TextInputAction.search,
                onSubmitted: onSearch,
                textAlignVertical: TextAlignVertical.center,
                decoration: InputDecoration(
                  hintText: context.l10n.searchHint,
                  hintStyle: AppText.body.copyWith(color: Tokens.slate),
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  filled: false,
                  isCollapsed: true,
                  contentPadding: EdgeInsets.zero,
                ),
              ),
            ),
            const SizedBox(width: Tokens.sSm),
            // Filter circle, inset inside the pill, same height minus a small gap.
            Padding(
              padding: const EdgeInsets.all(Tokens.sXs),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: AppGradients.primary,
                      shape: BoxShape.circle,
                    ),
                    child: Material(
                      type: MaterialType.transparency,
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: onFilter,
                        child: const SizedBox(
                          width: _height - Tokens.sSm,
                          height: _height - Tokens.sSm,
                          child: Icon(
                            AppIcons.filter,
                            color: Colors.white,
                            size: 20,
                          ),
                        ),
                      ),
                    ),
                  ),
                  if (filterCount > 0)
                    PositionedDirectional(
                      top: -2,
                      end: -2,
                      child: Container(
                        constraints: const BoxConstraints(
                          minWidth: 18,
                          minHeight: 18,
                        ),
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        decoration: BoxDecoration(
                          color: Tokens.flag,
                          borderRadius: BorderRadius.circular(
                            Tokens.radiusFull,
                          ),
                          border: Border.all(color: Tokens.paper, width: 2),
                        ),
                        child: Center(
                          child: Text(
                            '$filterCount',
                            style: AppText.micro.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              height: 1,
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// "مختارة لك" rail at the top of the feed — only for signed-in users with
/// favourites. Hidden (shrinks) otherwise.
class _RecommendedRail extends ConsumerWidget {
  const _RecommendedRail();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final recommended =
        ref.watch(recommendedProvider).asData?.value ?? const [];
    if (recommended.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.sMd),
      child: ListingRail(
        title: context.l10n.recommendedTitle,
        listings: recommended,
        onOpen: (listing) => context.push(
          '${ListingDetailScreen.path}/${listing.id}',
          extra: listing,
        ),
      ),
    );
  }
}

class _ResultsList extends StatelessWidget {
  const _ResultsList({
    required this.listings,
    required this.favouriteIds,
    required this.comparingIds,
    required this.onRefresh,
    required this.onResetCategory,
    required this.onOpen,
    required this.onToggleFavourite,
    required this.onToggleCompare,
    required this.onContact,
  });

  final List<Listing> listings;
  final Set<String> favouriteIds;
  final Set<String> comparingIds;
  final Future<void> Function() onRefresh;
  final VoidCallback onResetCategory;
  final void Function(Listing listing) onOpen;
  final void Function(String id) onToggleFavourite;
  final void Function(Listing listing) onToggleCompare;
  final void Function(String id, EnquiryChannel channel) onContact;

  @override
  Widget build(BuildContext context) {
    if (listings.isEmpty) {
      return EmptyState(
        icon: AppIcons.search,
        title: context.l10n.noResultsTitle,
        message: context.l10n.noResultsMsg,
        actionLabel: context.l10n.showAllCategories,
        onAction: onResetCategory,
      );
    }
    return RefreshIndicator(
      color: Tokens.petrol,
      onRefresh: onRefresh,
      child: ListView.separated(
        // Side margins on the feed; bottom clears the floating nav.
        padding: const EdgeInsets.fromLTRB(
          Tokens.sLg,
          Tokens.sSm,
          Tokens.sLg,
          96,
        ),
        itemCount: listings.length + 1,
        separatorBuilder: (_, _) => const SizedBox(height: Tokens.sXs),
        itemBuilder: (context, i) {
          if (i == 0) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const _RecommendedRail(),
                Padding(
                  padding: const EdgeInsets.only(bottom: Tokens.sSm),
                  child: SectionHeader(
                    title: context.l10n.featuredTitle,
                    trailing: Fmt.number(listings.length),
                  ),
                ),
              ],
            );
          }
          final listing = listings[i - 1];
          return ListingCard(
            listing: listing,
            isFavourite: favouriteIds.contains(listing.id),
            isComparing: comparingIds.contains(listing.id),
            onTap: () => onOpen(listing),
            onFavourite: () => onToggleFavourite(listing.id),
            onCompare: () => onToggleCompare(listing),
            onCall: () => onContact(listing.id, EnquiryChannel.call),
            onWhatsapp: () => onContact(listing.id, EnquiryChannel.whatsapp),
          );
        },
      ),
    );
  }
}

class _LoadingList extends StatelessWidget {
  const _LoadingList();

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        96,
      ),
      itemCount: 3,
      separatorBuilder: (_, _) => const SizedBox(height: Tokens.sLg),
      itemBuilder: (_, _) => const _SkeletonCard(),
    );
  }
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard();

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          child: const AspectRatio(
            aspectRatio: 4 / 3,
            child: SkeletonBox(height: double.infinity, radius: 0),
          ),
        ),
        Transform.translate(
          offset: const Offset(0, -Tokens.s2xl),
          child: Container(
            padding: const EdgeInsets.all(Tokens.sMd + 2),
            decoration: BoxDecoration(
              color: Tokens.surface,
              borderRadius: BorderRadius.circular(Tokens.radiusL),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                SkeletonBox(width: 180, height: 16),
                SizedBox(height: Tokens.sSm),
                SkeletonBox(width: 120, height: 18),
                SizedBox(height: Tokens.sMd),
                SkeletonBox(width: 220, height: 22),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
