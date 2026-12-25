package fr.lucas.macollec

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // L'heure et la batterie s'écrivent en clair, sur le fond foncé de l'appli
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
    )
    super.onCreate(savedInstanceState)

    // Android dessine les applis sous ses propres barres : on garde la nôtre entre l'heure en haut,
    // les boutons en bas, et au-dessus du clavier quand il est ouvert
    val contenu = findViewById<View>(android.R.id.content)
    contenu.setBackgroundColor(Color.parseColor("#08262e"))
    ViewCompat.setOnApplyWindowInsetsListener(contenu) { vue, bords ->
      val b = bords.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
      )
      vue.setPadding(b.left, b.top, b.right, b.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }
}
