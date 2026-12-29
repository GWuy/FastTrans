export type Language = string; export type ProviderType = 'google'|'deepl'|'openai'|'custom';
export interface TranslationRequest { id:string; sourceText:string; sourceLanguage:Language; targetLanguage:Language; provider:string; createdAt:string }
export interface TranslationResult { id:string; originalText:string; translatedText:string; sourceLanguage:Language; targetLanguage:Language; provider:string; duration:number; createdAt:string }
export interface TranslationProvider { id:string; name:string; type:ProviderType; enabled:boolean; configuration:Record<string, unknown> }
export interface Story { id:string; title:string; author?:string; sourceUrl:string; sourceWebsite:string; coverUrl?:string; createdAt:string; updatedAt:string }
export interface Chapter { id:string; storyId:string; title:string; chapterNumber:number; sourceUrl:string; content:string; translatedContent?:string; createdAt:string; updatedAt:string }
export interface ReadingProgress { storyId:string; chapterId:string; scrollPosition:number; lastReadAt:string }
export interface ITranslationProvider { translate(request:TranslationRequest):Promise<TranslationResult> }
