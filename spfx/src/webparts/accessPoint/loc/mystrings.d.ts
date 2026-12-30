declare interface IAccessPointWebPartStrings {
  PropertyPaneDescription: string;
  BasicGroupName: string;
  ConfigUrlLabel: string;
  ConfigUrlDescription: string;
  InitialToolLabel: string;
  AuditorGroupName: string;
  AuditorHelp: string;
  AuditorApiUrlLabel: string;
  AuditorAppIdUriLabel: string;
  Loading: string;
  LoadError: string;
}

declare module 'AccessPointWebPartStrings' {
  const strings: IAccessPointWebPartStrings;
  export = strings;
}
