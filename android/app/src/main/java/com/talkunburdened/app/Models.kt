package com.talkunburdened.app

data class ChatPartner(
    val id: String,
    val name: String,
    val bio: String,
    val languages: String,
    val status: String,
)

data class ChatMessage(
    val id: String,
    val role: String,
    val body: String,
    val isAi: Boolean,
)

data class ChatSession(val id: String, val status: String)

data class AuthTokens(val accessToken: String, val refreshToken: String)
