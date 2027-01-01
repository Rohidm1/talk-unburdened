package com.talkunburdened.app

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val TalkColors = lightColorScheme(
    primary = Color(0xFF81551D),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFF4DFC0),
    onPrimaryContainer = Color(0xFF2C1A04),
    secondary = Color(0xFF58635A),
    background = Color(0xFFF7F5F0),
    surface = Color(0xFFFFFEFA),
    surfaceVariant = Color(0xFFEAE7DF),
    onSurface = Color(0xFF262720),
    onSurfaceVariant = Color(0xFF5C5D54),
)

@Composable
fun TalkUnburdenedTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = TalkColors, content = content)
}
