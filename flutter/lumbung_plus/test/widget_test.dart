import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lumbung_plus/main.dart';

void main() {
  testWidgets('LumbungPlusApp smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: LumbungPlusApp()));
    expect(find.byType(LumbungPlusApp), findsOneWidget);
  });
}
