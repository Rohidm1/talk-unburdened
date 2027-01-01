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
    val createdAt: String = "",
)

data class ChatSession(val id: String, val status: String)

data class AuthTokens(val accessToken: String, val refreshToken: String)

data class AppUiState(
    val signedIn: Boolean = false,
    val isOnline: Boolean = true,
    val showPrivacy: Boolean = false,
    val showSos: Boolean = false,
    val selectedPartner: ChatPartner? = null,
    val chatSession: ChatSession? = null,
    val partners: List<ChatPartner> = emptyList(),
    val messages: List<ChatMessage> = emptyList(),
    val statusText: String? = null,
    val busy: Boolean = false,
    val sending: Boolean = false,
    val deletingAccount: Boolean = false,
    val errorText: String? = null,
    val infoMessage: String? = null,
)
