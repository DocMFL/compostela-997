#include "QuestNarrativeSubsystem.h"
#include "Compostela997.h"

void UQuestNarrativeSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);

	// Estado inicial de campaña: verano del año 997, tras la quema de Iria Flavia
	QuestStages.Add(FName("cenizas"), 10);
	ReputationByFaction.Add(EFactionType::Citizen, 0);
	ReputationByFaction.Add(EFactionType::Guard, 0);
	ReputationByFaction.Add(EFactionType::Church, 0);
	ReputationByFaction.Add(EFactionType::Villager, 0);

	UE_LOG(LogCompostela, Log, TEXT("[Narrative] Subsistema de Compostela 997 inicializado (misión inicial: cenizas=10)."));
}

void UQuestNarrativeSubsystem::SetQuestStage(FName QuestId, int32 StageId)
{
	const int32 Current = GetQuestStage(QuestId);
	if (StageId <= Current)
	{
		return;
	}

	QuestStages.Add(QuestId, StageId);
	UE_LOG(LogCompostela, Log, TEXT("[Narrative] Misión %s -> etapa %d"), *QuestId.ToString(), StageId);
	OnQuestStageAdvanced.Broadcast(QuestId, StageId);
}

int32 UQuestNarrativeSubsystem::GetQuestStage(FName QuestId) const
{
	if (const int32* Found = QuestStages.Find(QuestId))
	{
		return *Found;
	}
	return 0;
}

void UQuestNarrativeSubsystem::SetStoryFlag(FName FlagName, int32 Value)
{
	StoryFlags.Add(FlagName, Value);
}

int32 UQuestNarrativeSubsystem::GetStoryFlag(FName FlagName) const
{
	if (const int32* Found = StoryFlags.Find(FlagName))
	{
		return *Found;
	}
	return 0;
}

void UQuestNarrativeSubsystem::AddFactionReputation(EFactionType Faction, int32 Delta)
{
	int32& Rep = ReputationByFaction.FindOrAdd(Faction);
	Rep = FMath::Clamp(Rep + Delta, -100, 100);
}

int32 UQuestNarrativeSubsystem::GetFactionReputation(EFactionType Faction) const
{
	if (const int32* Found = ReputationByFaction.Find(Faction))
	{
		return *Found;
	}
	return 0;
}

bool UQuestNarrativeSubsystem::FindQuestRow(FName QuestId, FCompostelaQuestRow& OutRow) const
{
	if (!QuestsDataTable)
	{
		return false;
	}
	if (const FCompostelaQuestRow* Row = QuestsDataTable->FindRow<FCompostelaQuestRow>(QuestId, TEXT("FindQuestRow")))
	{
		OutRow = *Row;
		return true;
	}
	return false;
}
