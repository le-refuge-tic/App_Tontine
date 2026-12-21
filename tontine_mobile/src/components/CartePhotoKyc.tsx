import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { StyleSheet, Text, View } from "react-native";
import type { PhotoKyc } from "@/api/types";
import { QUALITE_PHOTO_KYC, TAILLE_MAX_PHOTO_KYC } from "@/constants/app";
import {
  LIB_KYC_CHOISIR_GALERIE,
  LIB_KYC_ERREUR_PERMISSION_CAMERA,
  LIB_KYC_ERREUR_PHOTO,
  LIB_KYC_ERREUR_PHOTO_LOURDE,
  LIB_KYC_PHOTO_AJOUTEE,
  LIB_KYC_PRENDRE_PHOTO,
  LIB_KYC_REPRENDRE,
} from "@/constants/libelles";
import { theme } from "@/theme";
import { Bouton } from "./Bouton";
import { Carte } from "./Carte";
import { Icone } from "./Icone";

interface Props {
  titre: string;
  aide: string;
  /** Nom du fichier envoyé (ex. « recto »). */
  nomFichier: string;
  photo: PhotoKyc | null;
  onChange: (photo: PhotoKyc) => void;
  /** Problème à montrer (permission refusée, photo trop lourde…). */
  onErreur: (message: string) => void;
  /** Selfie : caméra avant, et pas de galerie (plus difficile à truquer). */
  selfie?: boolean;
}

const OPTIONS_PHOTO: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: QUALITE_PHOTO_KYC,
  // Aucune donnée de position ni de l'appareil dans le fichier envoyé.
  exif: false,
  allowsEditing: false,
};

/** Une photo du dossier KYC : aperçu, puis « Prendre une photo » / « Galerie ». */
export function CartePhotoKyc({ titre, aide, nomFichier, photo, onChange, onErreur, selfie = false }: Props) {
  const garder = (resultat: ImagePicker.ImagePickerResult) => {
    if (resultat.canceled) return;
    const a = resultat.assets[0];
    if (!a) return;
    if (a.fileSize !== undefined && a.fileSize > TAILLE_MAX_PHOTO_KYC) {
      onErreur(LIB_KYC_ERREUR_PHOTO_LOURDE);
      return;
    }
    const type = a.mimeType ?? "image/jpeg";
    const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
    onChange({ uri: a.uri, type, nom: `${nomFichier}.${extension}` });
  };

  const prendrePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        onErreur(LIB_KYC_ERREUR_PERMISSION_CAMERA);
        return;
      }
      garder(
        await ImagePicker.launchCameraAsync({
          ...OPTIONS_PHOTO,
          cameraType: selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
        }),
      );
    } catch {
      onErreur(LIB_KYC_ERREUR_PHOTO);
    }
  };

  // Sélecteur de photos du système : aucune permission à demander.
  const choisirDansGalerie = async () => {
    try {
      garder(await ImagePicker.launchImageLibraryAsync(OPTIONS_PHOTO));
    } catch {
      onErreur(LIB_KYC_ERREUR_PHOTO);
    }
  };

  return (
    <Carte style={styles.carte}>
      <View style={styles.tete}>
        <Text style={[theme.typographie.titre3, styles.titre]}>{titre}</Text>
        {photo ? <Icone nom="checkmark-circle" taille={20} couleur={theme.couleurs.succes} /> : null}
      </View>
      <Text style={[theme.typographie.corps2, styles.aide]}>{aide}</Text>

      {photo ? (
        <Image
          source={{ uri: photo.uri }}
          style={[styles.apercu, selfie && styles.apercuSelfie]}
          contentFit="cover"
          accessibilityLabel={`${titre} : ${LIB_KYC_PHOTO_AJOUTEE}`}
        />
      ) : (
        <View style={[styles.vide, selfie && styles.apercuSelfie]}>
          <Icone nom={selfie ? "person-circle-outline" : "id-card-outline"} taille={40} couleur={theme.couleurs.primaireMoyen} />
        </View>
      )}

      <View style={styles.actions}>
        <Bouton
          libelle={photo ? LIB_KYC_REPRENDRE : LIB_KYC_PRENDRE_PHOTO}
          variante="secondaire"
          iconeGauche="camera-outline"
          onPress={() => void prendrePhoto()}
          style={styles.action}
        />
        {!selfie ? (
          <Bouton
            libelle={LIB_KYC_CHOISIR_GALERIE}
            variante="fantome"
            iconeGauche="images-outline"
            onPress={() => void choisirDansGalerie()}
            style={styles.action}
          />
        ) : null}
      </View>
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 10,
  },
  tete: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
  },
  aide: {
    color: theme.couleurs.texteSecondaire,
  },
  apercu: {
    width: "100%",
    aspectRatio: 1.6,
    borderRadius: theme.rayons.bouton,
    backgroundColor: theme.couleurs.primaireTresClair,
  },
  apercuSelfie: {
    aspectRatio: 1,
    alignSelf: "center",
    width: "60%",
  },
  vide: {
    width: "100%",
    aspectRatio: 1.6,
    borderRadius: theme.rayons.bouton,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: theme.couleurs.bordureForte,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  action: {
    flex: 1,
  },
});
