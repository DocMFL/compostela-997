#pragma once

#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "CompostelaTypes.generated.h"

/** Dirección del combate medieval cuerpo a cuerpo (guardia/tajo/estocada). */
UENUM(BlueprintType)
enum class ECombatDirection : uint8
{
	High     UMETA(DisplayName = "Alto"),
	Right    UMETA(DisplayName = "Derecha"),
	Low      UMETA(DisplayName = "Bajo"),
	Left     UMETA(DisplayName = "Izquierda"),
	Thrust   UMETA(DisplayName = "Estocada")
};

/** Nivel de búsqueda estilo GTA IV medieval (0..4 sellos). */
UENUM(BlueprintType)
enum class EWantedLevel : uint8
{
	None               UMETA(DisplayName = "Limpio"),
	Wanted             UMETA(DisplayName = "Requerido"),
	Pursued            UMETA(DisplayName = "Perseguido"),
	BloodCriminal      UMETA(DisplayName = "Reo de sangre"),
	EnemyOfCompostela  UMETA(DisplayName = "Enemigo de Compostela")
};

/** Facciones principales de la Compostela de 997. */
UENUM(BlueprintType)
enum class EFactionType : uint8
{
	Citizen   UMETA(DisplayName = "Ciudad"),
	Guard     UMETA(DisplayName = "Guardia"),
	Church    UMETA(DisplayName = "Iglesia"),
	Villager  UMETA(DisplayName = "Aldea de Sar"),
	Bandit    UMETA(DisplayName = "Bandidos"),
	Cordoban  UMETA(DisplayName = "Vanguardia de Almanzor")
};

/** Fila de DataTable para objetos (importable desde Content/Data/DT_Items.json). */
USTRUCT(BlueprintType)
struct FCompostelaItemRow : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Item")
	FText DisplayName;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Item")
	FName Category = NAME_None;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Item")
	FText Description;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats")
	float Damage = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats")
	float Defense = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats")
	float Speed = 1.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats")
	float ReachCm = 180.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Stats")
	float WeightKg = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Economy")
	int32 ValueSilver = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consumable")
	float FoodRestore = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consumable")
	float HealthRestore = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Consumable")
	float StaminaRestore = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	bool bIsQuestItem = false;
};

/** Etapa individual de una misión. */
USTRUCT(BlueprintType)
struct FCompostelaQuestStage
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	int32 StageId = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	FText Objective;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	FText JournalEntry;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	FName TargetNpcId = NAME_None;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	FVector MarkerLocationCm = FVector::ZeroVector;
};

/** Fila de DataTable para misiones (importable desde Content/Data/DT_Quests.json). */
USTRUCT(BlueprintType)
struct FCompostelaQuestRow : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	FText Title;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	bool bIsMainQuest = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quest")
	TArray<FCompostelaQuestStage> Stages;
};

/** Fila de DataTable para NPCs clave y multitud (importable desde Content/Data/DT_NPCs.json). */
USTRUCT(BlueprintType)
struct FCompostelaNpcRow : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "NPC")
	FText DisplayName;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "NPC")
	FText Title;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "NPC")
	EFactionType Faction = EFactionType::Citizen;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "NPC")
	bool bIsKeyCharacter = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "NPC")
	bool bIsCrowdAmbient = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	FName WeaponId = NAME_None;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	bool bHasShield = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	int32 CombatSkill = 3;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	float MaxHealth = 90.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Economy")
	int32 GoldSilver = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "World")
	FVector SpawnLocationCm = FVector::ZeroVector;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "World")
	float SpawnYawDeg = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "World")
	TArray<FVector> PatrolPointsCm;
};

/** Fila de DataTable para localizaciones (importable desde Content/Data/DT_Locations.json). */
USTRUCT(BlueprintType)
struct FCompostelaLocationRow : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	FText DisplayName;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	FString Icon;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	bool bKnownAtStart = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	bool bInsideCityWalls = true;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	FVector LocationCm = FVector::ZeroVector;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Location")
	float RotationYawDeg = 0.0f;
};
