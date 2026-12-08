import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../search/data/mock_listings.dart';
import '../controller/enquiries_controller.dart';
import 'widgets/enquiry_card.dart';

/// My enquiries (استفساراتي): the seeker's contact history (BUILD-DOC 6.1).
class EnquiriesScreen extends ConsumerWidget {
  const EnquiriesScreen({super.key});

  static const String path = '/enquiries';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final enquiries = ref.watch(enquiriesProvider);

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
              child: Text(l.enquiriesTitle, style: AppText.displayS),
            ),
            Expanded(
              child: enquiries.isEmpty
                  ? EmptyState(
                      icon: AppIcons.chat,
                      title: l.enquiriesEmptyTitle,
                      message: l.enquiriesEmptyMsg,
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(
                        Tokens.sLg,
                        Tokens.sSm,
                        Tokens.sLg,
                        96,
                      ),
                      itemCount: enquiries.length,
                      separatorBuilder: (_, _) =>
                          const SizedBox(height: Tokens.sMd),
                      itemBuilder: (context, i) {
                        final enquiry = enquiries[i];
                        final listing = findMockListing(enquiry.listingId);
                        if (listing == null) return const SizedBox.shrink();
                        return EnquiryCard(
                          listing: listing,
                          enquiry: enquiry,
                          onTap: () => context.push(
                            '${ListingDetailScreen.path}/${listing.id}',
                            extra: listing,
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
}
