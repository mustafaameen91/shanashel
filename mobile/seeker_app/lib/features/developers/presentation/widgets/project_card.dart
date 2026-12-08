import 'package:flutter/material.dart';

import '../../../../core/format/fmt.dart';
import '../../../../core/l10n/l10n.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/project.dart';

/// A single development project, sized for a horizontal rail.
class ProjectCard extends StatelessWidget {
  const ProjectCard({super.key, required this.project, this.onTap});

  final Project project;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final ready = project.status == ProjectStatus.ready;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        width: 240,
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          border: Border.all(color: Tokens.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 120,
              width: double.infinity,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.network(
                    project.imageUrl,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Container(color: Tokens.line),
                  ),
                  PositionedDirectional(
                    top: Tokens.sSm,
                    start: Tokens.sSm,
                    child: _statusChip(l, ready),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(Tokens.sMd),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    project.nameAr,
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      const Icon(
                        AppIcons.location,
                        size: 14,
                        color: Tokens.slate,
                      ),
                      const SizedBox(width: 2),
                      Expanded(
                        child: Text(
                          project.districtAr,
                          style: AppText.caption,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tokens.sSm),
                  Text(
                    l.projectUnitsCount(Fmt.number(project.units)),
                    style: AppText.caption.copyWith(
                      color: Tokens.petrol,
                      fontWeight: FontWeight.w700,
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

  Widget _statusChip(AppLocalizations l, bool ready) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 3),
      decoration: BoxDecoration(
        color: ready ? Tokens.petrol : Tokens.brass,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        ready ? l.projectStatusReady : l.projectStatusOffPlan,
        style: AppText.micro.copyWith(
          color: Colors.white,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
