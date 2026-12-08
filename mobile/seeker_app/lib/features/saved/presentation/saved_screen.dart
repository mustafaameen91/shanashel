import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../enquiries/controller/enquiries_controller.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../search/data/mock_listings.dart';
import '../controller/favourites_controller.dart';

/// Saved / wishlist tab (المحفوظة). Shows favourited listings (BUILD-DOC 6).
class SavedScreen extends ConsumerWidget {
  const SavedScreen({super.key});

  static const String path = '/saved';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final favIds = ref.watch(favouritesProvider);
    // Resolve ids -> listings (temporary mock lookup until the API exists).
    final listings = favIds
        .map(findMockListing)
        .whereType<Listing>()
        .toList(growable: false);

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
            Expanded(
              child: listings.isEmpty
                  ? EmptyState(
                      icon: AppIcons.favourite,
                      title: l.savedEmptyTitle,
                      message: l.savedEmptyMsg,
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(
                        Tokens.sLg,
                        Tokens.sSm,
                        Tokens.sLg,
                        96,
                      ),
                      itemCount: listings.length + 1,
                      separatorBuilder: (_, _) =>
                          const SizedBox(height: Tokens.sLg),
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
                          onFavourite: () => ref
                              .read(favouritesProvider.notifier)
                              .toggle(listing.id),
                          onCall: () => _contact(
                            context,
                            ref,
                            listing.id,
                            EnquiryChannel.call,
                          ),
                          onWhatsapp: () => _contact(
                            context,
                            ref,
                            listing.id,
                            EnquiryChannel.whatsapp,
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  void _contact(
    BuildContext context,
    WidgetRef ref,
    String id,
    EnquiryChannel channel,
  ) {
    final l = context.l10n;
    ref.read(enquiriesProvider.notifier).add(listingId: id, channel: channel);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(l.enquiryLogged(channel.label(l)))),
      );
  }
}
