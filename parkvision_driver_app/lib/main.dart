import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'screens/login_screen.dart';
import 'screens/shell_screen.dart';
import 'state/app_state.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final state = AppState();
  state.loadEntities(); // public list the sign-up needs; retried by the sign-up screen
  runApp(ParkVisionApp(state: state));
}

class ParkVisionApp extends StatelessWidget {
  const ParkVisionApp({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    return AppScope(
      state: state,
      child: MaterialApp(
        title: 'ParkVision AI',
        debugShowCheckedModeBanner: false,
        theme: buildAppTheme(),
        home: const _Root(),
      ),
    );
  }
}

/// Log in (01) until signed in, then the tabbed driver app.
class _Root extends StatelessWidget {
  const _Root();

  @override
  Widget build(BuildContext context) {
    final loggedIn = AppScope.of(context).isLoggedIn;
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      child: loggedIn
          ? const ShellScreen(key: ValueKey('shell'))
          : const LoginScreen(key: ValueKey('login')),
    );
  }
}
