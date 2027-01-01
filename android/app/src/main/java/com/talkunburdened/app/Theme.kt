package com.talkunburdened.app

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

private val LightColors = lightColorScheme(
    primary = Color(0xFF6D28D9),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFEDE9FE),
    onPrimaryContainer = Color(0xFF2E1065),
    secondary = Color(0xFFBE185D),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFFCE7F3),
    onSecondaryContainer = Color(0xFF500724),
    tertiary = Color(0xFF0E7490),
    background = Color(0xFFF8F7FC),
    onBackground = Color(0xFF1A1625),
    surface = Color(0xFFFFFFFF),
    surfaceVariant = Color(0xFFEEEBF7),
    onSurface = Color(0xFF1A1625),
    onSurfaceVariant = Color(0xFF58516B),
    error = Color(0xFFBA1A1A),
    errorContainer = Color(0xFFFFDAD6),
    onErrorContainer = Color(0xFF410002),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFFC084FC),
    onPrimary = Color(0xFF25064C),
    primaryContainer = Color(0xFF3B1A6E),
    onPrimaryContainer = Color(0xFFF3E8FF),
    secondary = Color(0xFFF472B6),
    onSecondary = Color(0xFF4B0928),
    secondaryContainer = Color(0xFF5A1636),
    onSecondaryContainer = Color(0xFFFCE7F3),
    tertiary = Color(0xFF67E8F9),
    background = Color(0xFF0E0B14),
    onBackground = Color(0xFFF4F1FA),
    surface = Color(0xFF161121),
    surfaceVariant = Color(0xFF261F36),
    onSurface = Color(0xFFF4F1FA),
    onSurfaceVariant = Color(0xFFBDB4D1),
    error = Color(0xFFFFB4AB),
    errorContainer = Color(0xFF690005),
    onErrorContainer = Color(0xFFFFDAD6),
)

@Composable
fun TalkUnburdenedTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> DarkColors
        else -> LightColors
    }
    MaterialTheme(colorScheme = colorScheme, content = content)
}
