/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

plugins {
    id("com.android.application")
}

val admobAppId = providers.gradleProperty("ADMOB_APP_ID")
    .orElse("ca-app-pub-3940256099942544~3347511713")

android {
    namespace = "com.corebreaker.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.corebreaker.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        manifestPlaceholders["ADMOB_APP_ID"] = admobAppId.get()
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )

            val storePath = providers.gradleProperty("RELEASE_STORE_FILE").orNull
            if (storePath != null) {
                signingConfig = signingConfigs.create("release")
                signingConfig?.storeFile = file(storePath)
                signingConfig?.storePassword = providers.gradleProperty("RELEASE_STORE_PASSWORD").orNull
                signingConfig?.keyAlias = providers.gradleProperty("RELEASE_KEY_ALIAS").orNull
                signingConfig?.keyPassword = providers.gradleProperty("RELEASE_KEY_PASSWORD").orNull
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
