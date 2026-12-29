export class ExtensionError extends Error { constructor(message:string, public code:string, options?:ErrorOptions){super(message,options);this.name='ExtensionError'} }
export class NetworkError extends ExtensionError { constructor(message:string, options?:ErrorOptions){super(message,'NETWORK_ERROR',options)} }
export class StorageError extends ExtensionError { constructor(message:string, options?:ErrorOptions){super(message,'STORAGE_ERROR',options)} }
export class ValidationError extends ExtensionError { constructor(message:string, options?:ErrorOptions){super(message,'VALIDATION_ERROR',options)} }
