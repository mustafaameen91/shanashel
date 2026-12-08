import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../shared/widgets/skeleton.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../search/data/search_repository.dart';
import '../controller/favourites_controller.dart';

/// Saved / wishlist tab (المحفوظة). Favourited ids resolved through the API in
/// one request (GET /listings?ids=); listings that went off-market drop out.
class SavedScreen extends ConsumerWidget {
  const SavedScreen({super.key});

  static const String path = '/saved';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final favIds = ref.watch(favouritesProvider);
    final key = (favIds.toList()..sort()).join(',');
    final async = ref.watch(listingsByIdsProvider(key));

    Widget body;
    if (favIds.isEmpty) {
      body = EmptyState(
        icon: AppIcons.favourite,
        title: l.savedEmptyTitle,
        message: l.savedEmptyMsg,
        actionLabel: l.browseListings,
        onAction: () => context.go('/search'),
      );
    } else {
      body = async.when(
        // Keep showing the previous grid while a toggle refetches.
        skipLoadingOnReload: true,
        loading: () => ListView(
          padding: const EdgeInsets.all(Tokens.sLg),
          children: const [
            SkeletonBox(height: 260, radius: Tokens.radiusL),
            SizedBox(height: Tokens.sLg),
            SkeletonBox(height: 260, radius: Tokens.radiusL),
          ],
        ),
        error: (_, _) => EmptyState(
          icon: AppIcons.error,
          title: l.loadErrorTitle,
          message: l.loadErrorMsg,
          actionLabel: l.retry,
          onAction: () => ref.invalidate(listingsByIdsProvider(key)),
        ),
        data: (all) {
          // Preserve the user's save order (newest first) and live toggles.
          final byId = {for (final x in all) x.id: x};
          final listings = [
            for (final id in favIds)
              if (byId[id] != null) byId[id]!,
          ];
          if (listings.isEmpty) {
            return EmptyState(
              icon: AppIcons.favourite,
              title: l.savedEmptyTitle,
              message: l.savedEmptyMsg,
              actionLabel: l.browseListings,
              onAction: () => context.go('/search'),
            );
          }
          return ListView.separated(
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
                return Padding(
                  padding: const EdgeInsets.only(bottom: Tokens.sSm),
                  child: Text(
                    l.savedCount(Fmt.number(listings.length)),
                    style: AppText.caption,
                  ),
                );
              }
              final listing = listings[i - 1];
              return ListingCard(
                listing: listing,
                isFavourite: true,
                onTap: () => context.push(
                  '${ListingDetailScreen.path}/${listing.id}',
                  extra: listing,
                ),
                onFavourite: () =>
                    ref.read(favouritesProvider.notifier).toggle(listing.id),
                onCall: () => contactListing(
                  context,
                  ref,
                  listing.id,
                  EnquiryChannel.call,
                ),
                onWhatsapp: () => contactListing(
                  context,
                  ref,
                  listing.id,
                  EnquiryChannel.whatsapp,
                ),
              );
            },
          );
        },
      );
    }

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Tokens.sLg,
                Tokens.sMd,
                Tokens.sLg,
                Tokens.sSm,
              ),
              child: Text(l.savedTitle, style: AppText.displayS),
            ),
            Expanded(child: body),
          ],
        ),
      ),
    );
  }
}
