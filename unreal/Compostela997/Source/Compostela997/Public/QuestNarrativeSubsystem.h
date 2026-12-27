#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "CompostelaTypes.h"
#include "QuestNarrativeSubsystem.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnQuestStageAdvanced, FName, QuestId, int32, NewStage);

/**
 * Subsistema narrativo global de Compostela 997.
 * Conserva el progreso de las 10 misiones (6 principales + 4 secundarias), banderas de historia y reputación por facción.
 */
UCLASS()
class COMPOSTELA997_API UQuestNarrativeSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	/** Avanza una misión a la etapa dada (mismo esquema numérico 10..100 que la versión web). */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Narrative")
	void SetQuestStage(FName QuestId, int32 StageId);

	UFUNCTION(BlueprintPure, Category = "Compostela|Narrative")
	int32 GetQuestStage(FName QuestId) const;

	UFUNCTION(BlueprintCallable, Category = "Compostela|Narrative")
	void SetStoryFlag(FName FlagName, int32 Value = 1);

	UFUNCTION(BlueprintPure, Category = "Compostela|Narrative")
	int32 GetStoryFlag(FName FlagName) const;

	UFUNCTION(BlueprintCallable, Category = "Compostela|Narrative")
	void AddFactionReputation(EFactionType Faction, int32 Delta);

	UFUNCTION(BlueprintPure, Category = "Compostela|Narrative")
	int32 GetFactionReputation(EFactionType Faction) const;

	/** Busca una fila de misión en la DataTable asignada (importada desde Content/Data/DT_Quests.json). */
	UFUNCTION(BlueprintPure, Category = "Compostela|Narrative")
	bool FindQuestRow(FName QuestId, FCompostelaQuestRow& OutRow) const;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Compostela|Data")
	TObjectPtr<UDataTable> QuestsDataTable;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Compostela|Data")
	TObjectPtr<UDataTable> ItemsDataTable;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Compostela|Data")
	TObjectPtr<UDataTable> NpcsDataTable;

	UPROPERTY(BlueprintAssignable, Category = "Compostela|Narrative")
	FOnQuestStageAdvanced OnQuestStageAdvanced;

private:
	UPROPERTY()
	TMap<FName, int32> QuestStages;

	UPROPERTY()
	TMap<FName, int32> StoryFlags;

	UPROPERTY()
	TMap<EFactionType, int32> ReputationByFaction;
};
