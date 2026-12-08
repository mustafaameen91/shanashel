// TEMPORARY dev-only automation hook for simulator verification. REMOVE before finishing.
import 'dart:async';
import 'dart:io';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'features/home/home_screen.dart';
import 'router.dart';

const _file = '/private/tmp/claude-501/s/224746254718/scratchpad/aa/nav.txt';

class DevNav extends ConsumerStatefulWidget {
  const DevNav({super.key, required this.child});
  final Widget child;
  @override
  ConsumerState<DevNav> createState() => _DevNavState();
}

class _DevNavState extends ConsumerState<DevNav> {
  Timer? _t;
  String? _last;
  int _ptr = 900;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(milliseconds: 600), (_) => _poll());
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> _pointer(List<Offset> path, {Duration hold = Duration.zero}) async {
    final id = _ptr++;
    final b = GestureBinding.instance;
    b.handlePointerEvent(PointerDownEvent(pointer: id, position: path.first));
    if (hold > Duration.zero) await Future<void>.delayed(hold);
    var prev = path.first;
    for (final p in path.skip(1)) {
      await Future<void>.delayed(const Duration(milliseconds: 16));
      b.handlePointerEvent(PointerMoveEvent(pointer: id, position: p, delta: p - prev));
      prev = p;
    }
    await Future<void>.delayed(const Duration(milliseconds: 30));
    b.handlePointerEvent(PointerUpEvent(pointer: id, position: path.last));
  }

  List<Offset> _line(Offset a, Offset b, int steps) => [for (var i = 0; i <= steps; i++) Offset.lerp(a, b, i / steps)!];

  Future<void> _poll() async {
    final f = File(_file);
    if (!f.existsSync()) return;
    final body = f.readAsStringSync();
    if (_last == null || body == _last) {
      _last = body;
      return;
    }
    _last = body;
    for (final line in body.split('\n')) {
      final p = line.trim().split(RegExp(r'\s+'));
      if (p.isEmpty || p.first.isEmpty || p.first == '#') continue;
      final router = ref.read(routerProvider);
      double d(int i) => double.parse(p[i]);
      switch (p.first) {
        case 'go':
          router.go(p[1]);
        case 'push':
          router.push(p[1]);
        case 'pop':
          router.pop();
        case 'tab':
          ref.read(homeTabProvider.notifier).state = int.parse(p[1]);
        case 'tap':
          await _pointer([Offset(d(1), d(2))]);
        case 'long':
          await _pointer([Offset(d(1), d(2))], hold: const Duration(milliseconds: 700));
        case 'drag':
          await _pointer(_line(Offset(d(1), d(2)), Offset(d(3), d(4)), 30), hold: const Duration(milliseconds: 700));
        case 'swipe':
          await _pointer(_line(Offset(d(1), d(2)), Offset(d(3), d(4)), 12));
        case 'wait':
          await Future<void>.delayed(Duration(milliseconds: int.parse(p[1])));
      }
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
